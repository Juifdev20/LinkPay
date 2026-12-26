import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { sumByCurrency } from '../common/utils/currency';
import { toPublicProfile } from '../users/users.service';
import { toPublicOrganization } from '../organizations/organizations.service';

/**
 * A payment made with the old simulated provider ("mock", removed on 21/10/2026): no real money moved. It must never
 * count in the platform's volume or commissions. `payment_intents` is the embedded row of the transaction (an object,
 * or a one-item array depending on how PostgREST reads the link).
 */
export function isTestTransaction(row: { psp_reference?: string | null; payment_intents?: any } | null | undefined): boolean {
  if (!row) return false;
  const intent = Array.isArray(row.payment_intents) ? row.payment_intents[0] : row.payment_intents;
  return intent?.psp_provider === 'mock' || String(row.psp_reference ?? '').toLowerCase().startsWith('mock');
}

@Injectable()
export class AdminService {
  constructor(private supabaseService: SupabaseService) {}

  async getDashboardStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { count: totalUsers } = await this.supabaseService.getClient()
      .from('profiles').select('*', { count: 'exact', head: true });

    const { count: totalMerchants } = await this.supabaseService.getClient()
      .from('merchants').select('*', { count: 'exact', head: true });

    const { count: activeMerchants } = await this.supabaseService.getClient()
      .from('merchants').select('*', { count: 'exact', head: true }).eq('status', 'active');

    const { count: allTransactions } = await this.supabaseService.getClient()
      .from('transactions').select('*', { count: 'exact', head: true });

    // Simulated ("mock") payments are not real money: counted apart, never in the totals below.
    const { count: testTransactions } = await this.supabaseService.getClient()
      .from('transactions').select('id, payment_intents!inner(psp_provider)', { count: 'exact', head: true })
      .eq('payment_intents.psp_provider', 'mock');

    const { count: allToday } = await this.supabaseService.getClient()
      .from('transactions').select('*', { count: 'exact', head: true }).gte('created_at', today.toISOString());

    const { data: successData } = await this.supabaseService.getClient()
      .from('transactions').select('amount_cents, net_cents, currency, psp_reference, payment_intents(psp_provider)').eq('status', 'SUCCESS');

    const volumeData = (successData || []).filter((t: any) => !isTestTransaction(t));
    const testData = (successData || []).filter((t: any) => isTestTransaction(t));
    const totalTransactions = Math.max(0, (allTransactions || 0) - (testTransactions || 0));
    const todayTransactions = allToday || 0;

    const volume = sumByCurrency(volumeData, 'amount_cents');
    const net = sumByCurrency(volumeData, 'net_cents');
    const testVolume = sumByCurrency(testData, 'amount_cents');

    const { count: pendingSettlements } = await this.supabaseService.getClient()
      .from('settlements').select('*', { count: 'exact', head: true }).eq('status', 'PENDING');

    const { count: pendingMerchants } = await this.supabaseService.getClient()
      .from('merchants').select('*', { count: 'exact', head: true }).eq('status', 'pending');

    const { count: pendingOrganizations } = await this.supabaseService.getClient()
      .from('organizations').select('*', { count: 'exact', head: true }).eq('status', 'pending').not('submitted_at', 'is', null);

    return {
      total_users: totalUsers || 0,
      total_merchants: totalMerchants || 0,
      active_merchants: activeMerchants || 0,
      pending_merchants: pendingMerchants || 0,
      pending_organizations: pendingOrganizations || 0,
      // Real money only (simulated payments are excluded and shown apart so nothing is hidden).
      total_transactions: totalTransactions,
      today_transactions: todayTransactions,
      test_transactions: testTransactions || 0,
      test_volume: testVolume,
      // Independent per-currency figures — never summed together.
      volume,
      net,
      commission: { CDF: volume.CDF - net.CDF, USD: volume.USD - net.USD },
      pending_settlements: pendingSettlements || 0,
    };
  }

  /** Every payment received by a merchant, newest first, with what the platform kept (commission) and whether it is a test. */
  async listTransactions(filters?: { page?: number; limit?: number }) {
    const page = filters?.page || 1;
    const limit = filters?.limit || 50;
    const { data, error, count } = await this.supabaseService.getClient()
      .from('transactions')
      .select('id, reference, status, currency, amount_cents, net_cents, psp_reference, created_at, merchant:merchants(name), payment_intents(psp_provider)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);
    if (error) throw new Error(`Failed to fetch transactions: ${error.message}`);

    const rows = (data || []).map((t: any) => {
      const intent = Array.isArray(t.payment_intents) ? t.payment_intents[0] : t.payment_intents;
      const merchant = Array.isArray(t.merchant) ? t.merchant[0] : t.merchant;
      return {
        id: t.id,
        reference: t.reference,
        status: t.status,
        currency: t.currency,
        amount_cents: t.amount_cents,
        net_cents: t.net_cents,
        commission_cents: Math.max(0, (t.amount_cents || 0) - (t.net_cents || 0)),
        merchant_name: merchant?.name ?? null,
        psp_provider: intent?.psp_provider ?? null,
        is_test: isTestTransaction(t),
        created_at: t.created_at,
      };
    });
    return { data: rows, total: count || 0, page, limit };
  }

  async listMerchants(filters?: { status?: string; page?: number; limit?: number }) {
    let query = this.supabaseService.getClient()
      .from('merchants').select('*', { count: 'exact' }).order('created_at', { ascending: false });

    if (filters?.status) query = query.eq('status', filters.status);

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    query = query.range((page - 1) * limit, page * limit - 1);

    const { data, error, count } = await query;
    if (error) throw new Error(`Failed to fetch merchants: ${error.message}`);
    return { data, total: count || 0, page, limit };
  }

  async updateMerchantStatus(id: string, status: string, notes?: string) {
    const { data, error } = await this.supabaseService.getClient()
      .from('merchants')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw new NotFoundException('Merchant not found');
    return data;
  }

  /** Lists organizations for the super-admin review screen. Defaults (no
   * `status` filter given) to "awaiting review" — 'pending' AND
   * submitted_at set — since that's this screen's whole purpose; a fresh
   * registration still mid-onboarding is also 'status=pending' but has no
   * submitted_at yet and must NOT show up here. Pass an explicit status
   * (e.g. 'active') to see something else instead. */
  async listOrganizations(filters?: { status?: string; page?: number; limit?: number }) {
    let query = this.supabaseService.getClient()
      .from('organizations').select('*', { count: 'exact' }).order('created_at', { ascending: false });

    if (!filters?.status || filters.status === 'pending') {
      query = query.eq('status', 'pending').not('submitted_at', 'is', null);
    } else {
      query = query.eq('status', filters.status);
    }

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    query = query.range((page - 1) * limit, page * limit - 1);

    const { data, error, count } = await query;
    if (error) throw new Error(`Failed to fetch organizations: ${error.message}`);
    return { data: (data || []).map((o: any) => toPublicOrganization(o)), total: count || 0, page, limit };
  }

  async listUsers(filters?: { page?: number; limit?: number }) {
    let query = this.supabaseService.getClient()
      .from('profiles').select('*', { count: 'exact' }).order('created_at', { ascending: false });

    const page = filters?.page || 1;
    const limit = filters?.limit || 20;
    query = query.range((page - 1) * limit, page * limit - 1);

    const { data, error, count } = await query;
    if (error) throw new Error(`Failed to fetch users: ${error.message}`);

    const ids = (data || []).map((u: any) => u.id);
    let rolesByUser: Record<string, string> = {};

    if (ids.length) {
      const { data: userRoles } = await this.supabaseService.getClient()
        .from('user_roles')
        .select('user_id, role:roles(slug)')
        .in('user_id', ids);

      rolesByUser = (userRoles || []).reduce((acc: Record<string, string>, ur: any) => {
        acc[ur.user_id] = ur.role?.slug || 'client';
        return acc;
      }, {});
    }

    // Never send PIN hashes / 2FA secrets / session columns to the admin's browser either.
    const enriched = (data || []).map((u: any) => ({ ...toPublicProfile(u), role: rolesByUser[u.id] || 'client' }));

    return { data: enriched, total: count || 0, page, limit };
  }

  async resetUserSession(userId: string) {
    const { error } = await this.supabaseService.getClient()
      .from('profiles')
      // Clear the device binding too — otherwise the freed session slot
      // would still silently "belong" to the old device_id, defeating the
      // point of a reset for a genuinely lost/stolen device.
      .update({ active_session_id: null, active_device_id: null })
      .eq('id', userId);

    if (error) {
      throw new Error(`Failed to reset session: ${error.message}`);
    }
    await this.revokeTokens(userId);

    return { success: true };
  }

  /** Kills every administrator token issued before now (a stolen one included). Best effort: migration 055 may be missing. */
  private async revokeTokens(userId: string) {
    try {
      await this.supabaseService.getClient().from('profiles').update({ tokens_valid_after: new Date().toISOString() }).eq('id', userId);
    } catch { /* ignore */ }
  }

  async assignRole(userId: string, roleSlug: string, merchantId?: string) {
    const { data: role } = await this.supabaseService.getClient()
      .from('roles').select('id').eq('slug', roleSlug).single();

    if (!role) throw new NotFoundException(`Role "${roleSlug}" not found`);

    // Never leave the platform without a super admin: demoting the last one
    // would lock everybody out of the money rules, with no way back but SQL.
    const { data: superRole } = await this.supabaseService.getClient().from('roles').select('id').eq('slug', 'super_admin').single();
    if (superRole && role.id !== superRole.id) {
      const { data: target } = await this.supabaseService.getClient().from('user_roles').select('role_id').eq('user_id', userId);
      const isSuperNow = (target || []).some((r: any) => r.role_id === superRole.id);
      if (isSuperNow) {
        const { count } = await this.supabaseService.getClient().from('user_roles').select('*', { count: 'exact', head: true }).eq('role_id', superRole.id);
        if ((count || 0) <= 1) throw new BadRequestException('Impossible : ce compte est le dernier super administrateur');
      }
    }

    // The JWT model only supports one "current" role per user — replace any
    // prior row(s) instead of accumulating, otherwise role lookups become
    // ambiguous (.single() fails and silently falls back to 'client').
    await this.supabaseService.getClient().from('user_roles').delete().eq('user_id', userId);

    const { data, error } = await this.supabaseService.getClient()
      .from('user_roles')
      .insert({
        user_id: userId,
        role_id: role.id,
        merchant_id: merchantId || null,
      })
      .select()
      .single();

    if (error) throw new Error(`Failed to assign role: ${error.message}`);
    await this.revokeTokens(userId); // a demoted administrator's tokens must not keep working
    return data;
  }
}
