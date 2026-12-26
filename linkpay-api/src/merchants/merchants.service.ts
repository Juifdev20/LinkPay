import { Injectable, NotFoundException, BadRequestException, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { BankSettingsService } from '../platform-settings/bank-settings.service';
import { validateBankDestination } from '../wallets/bank-account';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { AuthService } from '../auth/auth.service';
import { sumByCurrency } from '../common/utils/currency';
import { TEST_FLAG_COLUMNS, realTransactions } from '../common/utils/test-transaction';
import * as QRCode from 'qrcode';

@Injectable()
export class MerchantsService {
  private readonly logger = new Logger(MerchantsService.name);

  constructor(
    private supabaseService: SupabaseService,
    private authService: AuthService,
    private configService: ConfigService,
    @Optional() private bankSettings?: BankSettingsService,
  ) {}

  async createMerchant(
    ownerId: string,
    email: string,
    data: {
      name: string;
      legal_name?: string;
      phone?: string;
      email?: string;
      address?: string;
      city?: string;
      default_currency?: string;
    },
    options?: { organizationId?: string; elevateCallerRole?: boolean },
  ) {
    // Default true — the normal client-becomes-merchant upgrade path (the
    // only caller before organizations existed). An enterprise owner
    // creating a store under their org passes elevateCallerRole: false —
    // their canonical role must stay 'enterprise', only a merchant_users
    // row is added, exactly the multi-tenant-per-merchant mechanism below.
    const elevateCallerRole = options?.elevateCallerRole ?? true;

    const { data: merchant, error } = await this.supabaseService.getClient()
      .from('merchants')
      .insert({
        ...data,
        default_currency: data.default_currency || 'CDF',
        owner_id: ownerId,
        // Merchants go live immediately, same as a client — only
        // organizations (enterprise accounts) require admin approval.
        status: 'active',
        country: 'CD',
        organization_id: options?.organizationId || null,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create merchant: ${error.message}`);
    }

    const { data: role } = await this.supabaseService.getClient()
      .from('roles')
      .select('id')
      .eq('slug', 'merchant')
      .single();

    if (role) {
      await this.supabaseService.getClient().from('merchant_users').insert({
        merchant_id: merchant.id,
        user_id: ownerId,
        role_id: role.id,
        status: 'active',
      });

      if (elevateCallerRole) {
        // Elevate the global role too — RolesGuard reads role only from the JWT,
        // not from merchant_users, so without this the user stays "client" everywhere else.
        // The JWT model only supports one "current" role per user, so replace any
        // prior row(s) instead of accumulating — a leftover 'client' row alongside
        // this new 'merchant' one would make role lookups ambiguous (.single()
        // fails and silently falls back to 'client' on login/refresh).
        await this.supabaseService.getClient().from('user_roles').delete().eq('user_id', ownerId);
        await this.supabaseService.getClient().from('user_roles').insert({
          user_id: ownerId,
          role_id: role.id,
          merchant_id: merchant.id,
        });
      }
    }

    const access_token = elevateCallerRole
      ? await this.authService.generateToken(ownerId, email, 'merchant', merchant.id)
      : undefined;

    return { merchant, access_token };
  }

  async getMerchantById(id: string) {
    const { data, error } = await this.supabaseService.getClient()
      .from('merchants')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException('Merchant not found');
    }

    return this.ensureScanLinkPayQr(data);
  }

  async getMerchantByOwner(ownerId: string) {
    const { data, error } = await this.supabaseService.getClient()
      .from('merchants')
      .select('*')
      .eq('owner_id', ownerId)
      .single();

    if (error || !data) {
      throw new NotFoundException('No merchant account found');
    }

    return this.ensureScanLinkPayQr(data);
  }

  /** Public lookup for the "pay by ScanLinkPay number" flow — the merchant
   * counterpart of OrganizationsService.getOrganizationByScanLinkPayNumber().
   * Returns the same shape ({..., merchants: [self]}) so the payer's screen
   * and the quick-pay endpoint treat a standalone store exactly like an
   * organization with a single store. */
  async getMerchantByScanLinkPayNumber(scanlinkpayNumber: string) {
    const { data, error } = await this.supabaseService.getClient()
      .from('merchants')
      .select('id, name, legal_name, logo_url, scanlinkpay_number, organization:organizations!organization_id(name)')
      .eq('scanlinkpay_number', scanlinkpayNumber)
      .maybeSingle();

    // NB: `organizations!organization_id` names the foreign key on purpose. Since migrations 084/085 (supplier_profiles, supplier_stations) link
    // merchants and organizations a second way, an unnamed embed is ambiguous for PostgREST ("more than one relationship") and the whole
    // lookup failed — which used to be reported as "Numéro ScanLinkPay introuvable" (23/10/2026).
    // A database failure (e.g. a relation that no longer resolves after a deploy) must not look like "this number does not exist".
    if (error) {
      this.logger.error(`Lookup of the ScanLinkPay number ${scanlinkpayNumber} (merchants) failed: ${error.message}`);
      throw new ServiceUnavailableException('Le service est momentanément indisponible. Réessayez dans un instant.');
    }
    if (!data) {
      throw new NotFoundException('Numéro ScanLinkPay introuvable');
    }

    // A station of a business: the payer sees "Business · Station", so they
    // know whom they pay, and the payment is booked to that station only.
    const { organization, ...merchant } = data as typeof data & { organization?: { name?: string } | null };
    const orgName = organization?.name;
    return {
      ...merchant,
      name: orgName ? `${orgName} · ${merchant.name}` : merchant.name,
      merchants: [{ id: merchant.id, name: merchant.name, logo_url: merchant.logo_url }],
    };
  }

  /** Lazily generates and persists the merchant's fixed payment QR (encodes
   * the public /pay/{scanlinkpay_number} page) the first time the merchant
   * record is read — same recipe as the organization version in
   * organizations.service.ts. Tolerates a missing column by leaving the row
   * untouched, so nothing breaks while migration 061 is still pending. */
  private async ensureScanLinkPayQr(merchant: any) {
    if (!('scanlinkpay_number' in merchant)) return merchant;
    if (merchant.scanlinkpay_qr_url || !merchant.scanlinkpay_number) return merchant;

    try {
      const frontendUrl = this.configService.get<string>('FRONTEND_URL', 'http://localhost:5173');
      const payUrl = `${frontendUrl}/pay/${merchant.scanlinkpay_number}`;
      const qrBuffer = await QRCode.toBuffer(payUrl, {
        width: 400,
        margin: 2,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });

      const fileName = `merchant-${merchant.id}.png`;
      const { error: uploadError } = await this.supabaseService.getClient()
        .storage
        .from('qr-codes')
        .upload(fileName, qrBuffer, { contentType: 'image/png', upsert: true });

      if (uploadError) {
        this.logger.warn(`Failed to upload ScanLinkPay QR for merchant ${merchant.id}: ${uploadError.message}`);
        return merchant;
      }

      const { data: urlData } = this.supabaseService.getClient().storage.from('qr-codes').getPublicUrl(fileName);
      const { data: updated } = await this.supabaseService.getClient()
        .from('merchants')
        .update({ scanlinkpay_qr_url: urlData.publicUrl })
        .eq('id', merchant.id)
        .select()
        .single();

      return updated || { ...merchant, scanlinkpay_qr_url: urlData.publicUrl };
    } catch (err: any) {
      this.logger.warn(`ScanLinkPay QR generation failed for merchant ${merchant.id}: ${err.message}`);
      return merchant;
    }
  }

  async updateMerchant(id: string, updates: Record<string, any>) {
    const allowedFields = [
      'name', 'legal_name', 'phone', 'email', 'address', 'city',
      'settlement_account', 'status', 'commission_rule_id', 'default_currency',
    ];
    const filtered: Record<string, any> = {};

    for (const key of allowedFields) {
      if (updates[key] !== undefined) {
        filtered[key] = updates[key];
      }
    }

    // A bank account for the settlements is paid by hand: refuse a malformed one (or a bank not offered) now and keep it in its clean form.
    const account = filtered.settlement_account;
    if (account?.method === 'bank') {
      const bank = validateBankDestination({ bank: account.bank_name, account_number: account.number, account_name: account.holder_name }, await this.bankSettings?.enabledBanks());
      filtered.settlement_account = { ...account, bank_name: bank.bank, number: bank.account_number, holder_name: bank.account_name };
    }

    const { data, error } = await this.supabaseService.getClient()
      .from('merchants')
      .update({ ...filtered, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update merchant: ${error.message}`);
    }

    return data;
  }

  async getMerchantUsers(merchantId: string) {
    const { data, error } = await this.supabaseService.getClient()
      .from('merchant_users')
      .select('id, user_id, status, created_at, role:roles(slug, name)')
      .eq('merchant_id', merchantId);

    if (error) {
      throw new Error(`Failed to fetch merchant users: ${error.message}`);
    }

    // merchant_users.user_id references auth.users, not profiles, so
    // PostgREST can't embed profiles directly — join manually instead.
    const userIds = (data || []).map((mu: any) => mu.user_id);
    let profilesById: Record<string, any> = {};

    if (userIds.length) {
      const { data: profiles } = await this.supabaseService.getClient()
        .from('profiles')
        .select('id, full_name, email, phone')
        .in('id', userIds);

      profilesById = (profiles || []).reduce((acc: Record<string, any>, p: any) => {
        acc[p.id] = p;
        return acc;
      }, {});
    }

    return (data || []).map((mu: any) => ({
      ...mu,
      user: profilesById[mu.user_id] || null,
    }));
  }

  /**
   * Invites an existing user as cashier. Only a plain client account can be
   * invited: adding a cashier replaces the person's global role, so inviting
   * an admin, another store's owner or another store's cashier used to strip
   * them of their own access (any merchant could demote a super_admin just by
   * knowing their email).
   */
  /**
   * Removes one of THIS store's cashiers and returns them to a client
   * account. The role reset used to run whether or not the person was in
   * the team, so any merchant could demote any user — admins included — to
   * client by passing their id.
   */
  async removeMerchantUser(merchantId: string, ownerId: string, userId: string) {
    if (userId === ownerId) {
      throw new BadRequestException("Le propriétaire ne peut pas se retirer de sa propre boutique.");
    }

    const { data: cashierRole } = await this.supabaseService.getClient()
      .from('roles')
      .select('id')
      .eq('slug', 'cashier')
      .single();

    if (!cashierRole) {
      throw new NotFoundException('Role "cashier" not found');
    }

    const { data: removed, error } = await this.supabaseService.getClient()
      .from('merchant_users')
      .delete()
      .eq('merchant_id', merchantId)
      .eq('user_id', userId)
      .eq('role_id', cashierRole.id)
      .select('id');

    if (error) {
      throw new Error(`Failed to remove merchant user: ${error.message}`);
    }

    if (!removed || removed.length === 0) {
      throw new NotFoundException("Ce caissier ne fait pas partie de l'équipe de cette boutique.");
    }

    const { data: clientRole } = await this.supabaseService.getClient()
      .from('roles')
      .select('id')
      .eq('slug', 'client')
      .single();

    if (clientRole) {
      // Only touch the global role if it is still "cashier of this store".
      const { data: demoted } = await this.supabaseService.getClient()
        .from('user_roles')
        .delete()
        .eq('user_id', userId)
        .eq('role_id', cashierRole.id)
        .eq('merchant_id', merchantId)
        .select('id');

      if (demoted && demoted.length > 0) {
        await this.supabaseService.getClient().from('user_roles').insert({
          user_id: userId,
          role_id: clientRole.id,
        });
      }
    }

    return { success: true };
  }

  async getMerchantStats(merchantId: string) {
    return this.getStatsForMerchantIds([merchantId]);
  }

  /** Same shape as getMerchantStats(), summed across every id given — the
   * organization-level "aggregated across all my stores" stats reuse this
   * directly instead of a parallel query set. */
  async getStatsForMerchantIds(merchantIds: string[]) {
    if (!merchantIds.length) {
      return {
        total_transactions: 0,
        today_transactions: 0,
        today_volume: sumByCurrency(null, 'amount_cents'),
        volume: sumByCurrency(null, 'amount_cents'),
        net: sumByCurrency(null, 'net_cents'),
        pending: sumByCurrency(null, 'amount_cents'),
        pending_count: 0,
        failed_count: 0,
      };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const db = () => this.supabaseService.getClient();
    // Simulated ("mock") payments moved no real money: counted out of every figure below.
    const testCount = async (apply?: (q: any) => any): Promise<number> => {
      let q: any = db().from('transactions')
        .select('id, payment_intents!inner(psp_provider)', { count: 'exact', head: true })
        .in('merchant_id', merchantIds)
        .eq('payment_intents.psp_provider', 'mock');
      if (apply) q = apply(q);
      const { count } = await q;
      return count || 0;
    };

    const { count: allTransactions } = await db()
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .in('merchant_id', merchantIds);
    const totalTransactions = Math.max(0, (allTransactions || 0) - (await testCount()));

    const { count: allToday } = await db()
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .in('merchant_id', merchantIds)
      .gte('created_at', today.toISOString());
    const todayTransactions = Math.max(0, (allToday || 0) - (await testCount((q) => q.gte('created_at', today.toISOString()))));

    const { data: successRows } = await db()
      .from('transactions')
      .select(`amount_cents, net_cents, currency, ${TEST_FLAG_COLUMNS}`)
      .in('merchant_id', merchantIds)
      .eq('status', 'SUCCESS');
    const volumeData = realTransactions(successRows);

    const { data: todaySuccessRows } = await db()
      .from('transactions')
      .select(`amount_cents, currency, ${TEST_FLAG_COLUMNS}`)
      .in('merchant_id', merchantIds)
      .eq('status', 'SUCCESS')
      .gte('created_at', today.toISOString());
    const todayVolumeData = realTransactions(todaySuccessRows);

    const { data: pendingRows } = await db()
      .from('transactions')
      .select(`amount_cents, currency, ${TEST_FLAG_COLUMNS}`)
      .in('merchant_id', merchantIds)
      .in('status', ['PENDING', 'PROCESSING']);
    const pendingData = realTransactions(pendingRows);
    const pendingCount = pendingData.length;

    const { count: allFailed } = await db()
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .in('merchant_id', merchantIds)
      .eq('status', 'FAILED');
    const failedCount = Math.max(0, (allFailed || 0) - (await testCount((q) => q.eq('status', 'FAILED'))));

    return {
      total_transactions: totalTransactions,
      today_transactions: todayTransactions,
      today_volume: sumByCurrency(todayVolumeData, 'amount_cents'),
      // Independent per-currency figures — never summed together (a CDF
      // volume and a USD volume added as raw cents is a meaningless number).
      volume: sumByCurrency(volumeData, 'amount_cents'),
      net: sumByCurrency(volumeData, 'net_cents'),
      pending: sumByCurrency(pendingData, 'amount_cents'),
      pending_count: pendingCount || 0,
      failed_count: failedCount || 0,
    };
  }
}
