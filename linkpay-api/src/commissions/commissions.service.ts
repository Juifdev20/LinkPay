import { BadRequestException, Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

export interface CommissionResult {
  gross_cents: number;
  psp_fee_cents: number;
  platform_fee_cents: number;
  other_fees_cents: number;
  net_cents: number;
  total_fees_cents: number;
  total_cents: number;
  commission_rule_id: string | null;
}

@Injectable()
export class CommissionsService {
  private readonly logger = new Logger(CommissionsService.name);

  constructor(private supabaseService: SupabaseService) {}

  async calculateFees(
    amountCents: number,
    currency: string,
    merchantId: string | null,
    commissionModel: string,
  ): Promise<CommissionResult> {
    const rule = await this.getActiveRule(merchantId, currency);

    const pspFeeCents = this.estimatePspFee(amountCents);
    const platformFeeCents = this.calculateCommission(amountCents, rule);

    // Who bears the ScanLinkPay commission. SHARED: the merchant's half is fixed on the fee before any rounding below.
    let payerFeeCents =
      commissionModel === 'CUSTOMER_PAID' ? platformFeeCents
      : commissionModel === 'SHARED' ? platformFeeCents - Math.floor(platformFeeCents / 2)
      : 0;
    let merchantFeeCents = platformFeeCents - payerFeeCents;

    // Mobile Money / card providers (FlexPaie) only take whole currency units (see psp/amount-check.ts), so on a whole amount
    // the payer's share must be whole too. It is rounded DOWN and the few cents left go to the merchant: the payer never pays
    // more than the real commission. Rounding it UP (until 23/10/2026) turned a 0.05 USD commission into 1 USD — a 1 USD
    // subscription cost the payer 2 USD before FlexPaie's own fee. ScanLinkPay's commission does not change either way.
    if (payerFeeCents > 0 && amountCents % 100 === 0) {
      const wholePayerFee = Math.floor(payerFeeCents / 100) * 100;
      merchantFeeCents += payerFeeCents - wholePayerFee;
      payerFeeCents = wholePayerFee;
    }

    const netCents = amountCents - pspFeeCents - merchantFeeCents;
    const totalCents = amountCents + payerFeeCents;

    return {
      gross_cents: amountCents,
      psp_fee_cents: pspFeeCents,
      platform_fee_cents: platformFeeCents,
      other_fees_cents: 0,
      net_cents: Math.max(0, netCents),
      total_fees_cents: pspFeeCents + platformFeeCents,
      total_cents: totalCents,
      commission_rule_id: rule?.id || null,
    };
  }

  async calculateFeesPreview(
    amountCents: number,
    currency: string,
    merchantId: string | null,
    commissionModel: string,
  ): Promise<CommissionResult> {
    return this.calculateFees(amountCents, currency, merchantId, commissionModel);
  }

  private calculateCommission(amountCents: number, rule: any): number {
    if (!rule) return 0;

    const percentAmount = Math.floor(amountCents * parseFloat(rule.percent));
    let commission = percentAmount + (rule.fixed_cents || 0);

    if (rule.min_cents !== null && commission < rule.min_cents) {
      commission = rule.min_cents;
    }

    if (rule.max_cents !== null && commission > rule.max_cents) {
      commission = rule.max_cents;
    }

    return commission;
  }

  /**
   * What the payment provider costs the merchant. Zero with FlexPaie (and for wallet payments, which use no provider): FlexPaie
   * adds its own fee (about 2 %, 3 % by card) on top of what the PAYER is charged — 2.00 USD requested, 2.04 USD debited — and
   * credits the requested amount. Holding back an estimated 1.5 % from the merchant as well made that fee paid twice (23/10/2026).
   * The parameter stays for a provider that would bill the merchant instead.
   */
  private estimatePspFee(_amountCents: number): number {
    return 0;
  }

  /** `merchantId` null = la règle générale (celle que montre le simulateur de frais du site public). */
  private async getActiveRule(merchantId: string | null, currency: string): Promise<any> {
    const { data: merchant } = merchantId
      ? await this.supabaseService.getClient().from('merchants').select('commission_rule_id').eq('id', merchantId).single()
      : { data: null as any };

    if (merchant?.commission_rule_id) {
      const { data: rule } = await this.supabaseService.getClient()
        .from('commission_rules')
        .select('*')
        .eq('id', merchant.commission_rule_id)
        .eq('currency', currency)
        .eq('is_active', true)
        .single();
      if (rule) return rule;
    }

    // A merchant's pinned rule (commission_rule_id) is currency-agnostic by
    // design (one merchant, one preferred rule) — if it doesn't match the
    // currency being charged (e.g. pinned to a CDF rule but this payment is
    // in USD), fall through to the global rule for that currency below,
    // same as a merchant with no pinned rule at all.
    const { data: globalRule } = await this.supabaseService.getClient()
      .from('commission_rules')
      .select('*')
      .eq('applies_to', 'all')
      .eq('currency', currency)
      .eq('is_active', true)
      .order('valid_from', { ascending: false })
      .limit(1)
      .single();

    return globalRule;
  }

  /**
   * Checks what the super admin typed and says, in plain French, what is wrong. Before 20/12/2026 a bad value (a comma
   * "2,5", a percentage typed as 25 instead of 0.25, a minimum above the maximum) went to the database, which answered with
   * an error the screen did not show: "Créer" seemed to do nothing.
   */
  private cleanRule(data: {
    name: string; percent: string | number; fixed_cents?: number; min_cents?: number; max_cents?: number;
  }) {
    const name = (data.name ?? '').trim();
    if (!name) throw new BadRequestException('Donnez un nom à la règle.');

    const percent = Number(String(data.percent ?? '').trim().replace(',', '.'));
    if (!Number.isFinite(percent) || percent < 0) throw new BadRequestException('Le pourcentage est invalide.');
    if (percent > 0.5) throw new BadRequestException('Le pourcentage ne peut pas dépasser 50 %.');
    const roundedPercent = Math.round(percent * 10000) / 10000; // the column keeps 4 decimals: 0.0250 = 2,50 %

    const whole = (value: number | undefined, label: string) => {
      if (value === undefined || value === null) return undefined;
      if (!Number.isInteger(value) || value < 0) throw new BadRequestException(`${label} doit être un montant positif.`);
      return value;
    };
    const fixed = whole(data.fixed_cents, 'Les frais fixes');
    const min = whole(data.min_cents, 'Le minimum');
    const max = whole(data.max_cents, 'Le maximum');
    if (min !== undefined && max !== undefined && min > max) throw new BadRequestException('Le minimum ne peut pas dépasser le maximum.');
    if (roundedPercent === 0 && !fixed) throw new BadRequestException('Une règle sans pourcentage ni frais fixes ne rapporterait rien : indiquez au moins l\'un des deux.');

    return { name, percent: roundedPercent.toFixed(4), fixed_cents: fixed, min_cents: min, max_cents: max };
  }

  /** Only one rule per scope (same "applies_to", target and currency) counts at a time: the others are switched off. */
  private async deactivateOthersInScope(rule: { id: string; applies_to: string; target_id: string | null; currency: string }) {
    let query = this.supabaseService.getClient()
      .from('commission_rules')
      .update({ is_active: false, valid_until: new Date().toISOString() })
      .eq('applies_to', rule.applies_to)
      .eq('currency', rule.currency)
      .eq('is_active', true)
      .neq('id', rule.id);
    query = rule.target_id ? query.eq('target_id', rule.target_id) : query.is('target_id', null);
    const { error } = await query;
    if (error) {
      this.logger.error(`Could not switch off the previous commission rules: ${error.message}`);
      throw new InternalServerErrorException('La nouvelle règle est enregistrée, mais l\'ancienne n\'a pas pu être désactivée. Désactivez-la à la main.');
    }
  }

  async createRule(data: {
    name: string;
    description?: string;
    percent: string;
    fixed_cents?: number;
    min_cents?: number;
    max_cents?: number;
    applies_to?: string;
    target_id?: string;
    currency?: string;
  }, createdBy: string) {
    const clean = this.cleanRule(data);
    const appliesTo = data.applies_to || 'all';
    const currency = data.currency || 'CDF';
    const targetId = data.target_id || null;

    let versionQuery = this.supabaseService.getClient()
      .from('commission_rules')
      .select('version')
      .eq('applies_to', appliesTo)
      .eq('currency', currency);
    versionQuery = targetId ? versionQuery.eq('target_id', targetId) : versionQuery.is('target_id', null);
    const { data: existingRules } = await versionQuery.order('version', { ascending: false }).limit(1);

    const nextVersion = (existingRules?.[0]?.version || 0) + 1;

    const { data: rule, error } = await this.supabaseService.getClient()
      .from('commission_rules')
      .insert({
        name: clean.name,
        description: data.description,
        percent: clean.percent,
        fixed_cents: clean.fixed_cents ?? 0,
        min_cents: clean.min_cents ?? null,
        max_cents: clean.max_cents ?? null,
        applies_to: appliesTo,
        target_id: targetId,
        currency,
        version: nextVersion,
        is_active: true,
        valid_from: new Date().toISOString(),
        created_by: createdBy,
      })
      .select()
      .single();

    if (error) {
      this.logger.error(`Failed to create commission rule: ${error.message}`);
      throw new InternalServerErrorException(`La règle n'a pas pu être enregistrée (${error.message}).`);
    }

    // The new version replaces the one before it: two "active" rules for the same case would only confuse.
    await this.deactivateOthersInScope(rule);
    return rule;
  }

  /** Switches a rule back on (it replaces the active one of the same currency and scope). */
  async activateRule(ruleId: string) {
    const { data: rule, error } = await this.supabaseService.getClient()
      .from('commission_rules')
      .update({ is_active: true, valid_until: null, valid_from: new Date().toISOString() })
      .eq('id', ruleId)
      .select()
      .single();
    if (error || !rule) throw new NotFoundException('Règle de commission introuvable.');
    await this.deactivateOthersInScope(rule);
    return rule;
  }

  async listRules(filters?: { applies_to?: string; active_only?: boolean }) {
    let query = this.supabaseService.getClient()
      .from('commission_rules')
      .select('*')
      .order('created_at', { ascending: false });

    if (filters?.applies_to) {
      query = query.eq('applies_to', filters.applies_to);
    }
    if (filters?.active_only) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Failed to list rules: ${error.message}`);
    return data;
  }

  async deactivateRule(ruleId: string) {
    const { data, error } = await this.supabaseService.getClient()
      .from('commission_rules')
      .update({
        is_active: false,
        valid_until: new Date().toISOString(),
      })
      .eq('id', ruleId)
      .select()
      .single();

    if (error) throw new NotFoundException('Commission rule not found');
    return data;
  }
}
