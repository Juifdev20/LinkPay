import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'crypto';
import { lookup } from 'dns/promises';
import { SupabaseService } from '../supabase/supabase.service';
import { AuditService } from '../audit/audit.service';
import { CommissionsService } from '../commissions/commissions.service';
import {
  CONTENT_KEYS, ContentKey, DEFAULT_CONTENT, cleanContent, cleanFaq, cleanMessage, cleanRelease, cleanText, isPrivateAddress, sizeLabel,
} from './site.rules';

const MAX_FILE_BYTES = 600 * 1024 * 1024;
const PUBLIC_CACHE_MS = 30_000;

/**
 * Site vitrine : tout ce qu'il affiche vient d'ici (cahier des charges §14). Lecture publique en lecture seule (sans donnée
 * personnelle ni secret) ; écriture réservée au super admin, avec brouillon, publication, retour arrière et journal d'audit.
 */
@Injectable()
export class SiteService {
  private readonly logger = new Logger(SiteService.name);
  private cache: { at: number; data: any } | null = null;

  constructor(
    private supabase: SupabaseService,
    private audit: AuditService,
    private commissions: CommissionsService,
  ) {}

  private get db() { return this.supabase.getClient(); }
  private bust() { this.cache = null; }

  private assertKey(key: string): ContentKey {
    if (!(CONTENT_KEYS as readonly string[]).includes(key)) throw new NotFoundException('Réglage inconnu.');
    return key as ContentKey;
  }

  /** Une base sans la migration 098 ne doit pas casser le site : on sert les valeurs de départ. */
  private async rows<T = any>(q: PromiseLike<{ data: any; error: any }>, what: string): Promise<T[]> {
    const { data, error } = await q;
    if (error) { this.logger.warn(`${what} illisible (migration 098 appliquée ?) : ${error.message}`); return []; }
    return (data || []) as T[];
  }

  // ------------------------------------------------------------------ lecture publique

  private async published(): Promise<Record<ContentKey, any>> {
    const rows = await this.rows(this.db.from('site_content').select('key, published'), 'site_content');
    const out: any = {};
    for (const k of CONTENT_KEYS) out[k] = { ...DEFAULT_CONTENT[k], ...(rows.find((r: any) => r.key === k)?.published || {}) };
    return out;
  }

  private toRelease(r: any) {
    return { version: r.version, date: r.release_date, size: r.size_label || '', url: r.url, sha256: r.sha256 || undefined, notes: r.notes || undefined };
  }

  private async latestReleases() {
    const rows = await this.rows(this.db.from('site_releases').select('*').eq('published', true).order('release_date', { ascending: false }).order('created_at', { ascending: false }), 'site_releases');
    const pick = (p: string) => { const r = rows.find((x: any) => x.platform === p); return r ? this.toRelease(r) : null; };
    return { android: pick('android'), windows: pick('windows') };
  }

  /** Prix et règles réellement en vigueur : jamais recopiés dans le site. */
  private async pricing() {
    const prices = await this.rows(this.db.from('subscription_prices').select('currency, price_month_cents'), 'subscription_prices');
    const { data: st } = await this.db.from('subscription_settings').select('trial_days').eq('id', 1).maybeSingle();
    const { data: rule } = await this.db.from('commission_rules').select('percent, min_cents, max_cents').eq('applies_to', 'all').eq('currency', 'USD').eq('is_active', true).order('valid_from', { ascending: false }).limit(1).maybeSingle();
    const usd = prices.find((p: any) => p.currency === 'USD');
    const cdf = prices.find((p: any) => p.currency === 'CDF');
    const chosen = usd ?? cdf;
    return {
      ...(chosen ? { enterpriseMonthly: Number(chosen.price_month_cents) / 100, enterpriseCurrency: chosen.currency } : {}),
      ...(st?.trial_days != null ? { trialDays: st.trial_days } : {}),
      ...(rule ? { merchantPercent: Math.round(parseFloat(rule.percent) * 10000) / 100, merchantMin: rule.min_cents != null ? rule.min_cents / 100 : 0, merchantMax: rule.max_cents != null ? rule.max_cents / 100 : 0 } : {}),
    };
  }

  private async contacts() {
    const { data } = await this.db.from('platform_settings').select('support_phone, support_whatsapp, support_email').eq('id', 1).maybeSingle();
    return { phone: data?.support_phone || '', whatsapp: data?.support_whatsapp || '', email: data?.support_email || '' };
  }

  private async exchangeOpen(): Promise<boolean> {
    const { data } = await this.db.from('exchange_settings').select('enabled').eq('id', 1).maybeSingle();
    return !!data?.enabled;
  }

  /** Ce que lit le site (format de `SiteData` du site). La page « Bientôt » du bureau d'échange suit l'état réel du bureau. */
  async publicData() {
    if (this.cache && Date.now() - this.cache.at < PUBLIC_CACHE_MS) return this.cache.data;
    const [c, downloads, pricing, contacts, exchange] = await Promise.all([this.published(), this.latestReleases(), this.pricing(), this.contacts(), this.exchangeOpen()]);
    const banner = c.banner.message ? c.banner : null;
    const data = {
      downloads,
      stores: c.stores,
      availability: { ...c.availability, exchange },
      contacts,
      pricing,
      banner,
      services: c.status,
      texts: c.texts,
      company: c.company,
    };
    this.cache = { at: Date.now(), data };
    return data;
  }

  async publicReleases() {
    const rows = await this.rows(this.db.from('site_releases').select('*').eq('published', true).order('release_date', { ascending: false }), 'site_releases');
    return rows.map((r: any) => ({ platform: r.platform, ...this.toRelease(r) }));
  }

  async publicFaq() {
    const rows = await this.rows(this.db.from('site_faq').select('profile, question, answer, position').eq('published', true).order('position', { ascending: true }), 'site_faq');
    const groups = new Map<string, { q: string; a: string }[]>();
    for (const r of rows as any[]) { if (!groups.has(r.profile)) groups.set(r.profile, []); groups.get(r.profile)!.push({ q: r.question, a: r.answer }); }
    return [...groups.entries()].map(([profile, items]) => ({ profile, items }));
  }

  /** Simulateur de frais du site : les règles de commission actives, pas des taux écrits dans le site. */
  async feesPreview(amountCents: number, currency: string, model: string) {
    if (!['CDF', 'USD'].includes(currency)) throw new BadRequestException('Devise invalide.');
    if (!['MERCHANT_PAID', 'CUSTOMER_PAID', 'SHARED'].includes(model)) throw new BadRequestException('Modèle de commission invalide.');
    if (!Number.isInteger(amountCents) || amountCents < 100 || amountCents > 99_999_999_999) throw new BadRequestException('Le montant doit être compris entre 1 et 999 999 999,99.');
    const r = await this.commissions.calculateFeesPreview(amountCents, currency, null, model);
    return { currency, commission_model: model, amount_cents: amountCents, fee_cents: r.platform_fee_cents, total_cents: r.total_cents, net_cents: r.net_cents, rule_found: !!r.commission_rule_id };
  }

  async recordMessage(input: any) {
    if (input?.website) return { ok: true }; // piège à robots : on répond comme si c'était fait
    const m = cleanMessage(input);
    const { error } = await this.db.from('site_messages').insert(m);
    if (error) { this.logger.error(`site_messages: ${error.message}`); throw new ServiceUnavailableException("Le message n'a pas pu être enregistré. Merci de réessayer."); }
    this.logger.log(`Message du site (${m.kind}) reçu`);
    return { ok: true };
  }

  async recordDownload(platform: string, version?: string) {
    if (!['android', 'windows'].includes(platform)) throw new BadRequestException('Plateforme invalide.');
    await this.db.from('site_downloads').insert({ platform, version: cleanText(version, 30) || null });
    return { ok: true };
  }

  // ------------------------------------------------------------------ administration (super admin)

  async adminOverview() {
    const [content, releases, faq, messages, history, downloads] = await Promise.all([
      this.rows(this.db.from('site_content').select('*'), 'site_content'),
      this.rows(this.db.from('site_releases').select('*').order('release_date', { ascending: false }).order('created_at', { ascending: false }), 'site_releases'),
      this.rows(this.db.from('site_faq').select('*').order('profile').order('position'), 'site_faq'),
      this.rows(this.db.from('site_messages').select('*').order('created_at', { ascending: false }).limit(200), 'site_messages'),
      this.rows(this.db.from('site_content_history').select('id, key, version, action, changed_by, created_at').order('id', { ascending: false }).limit(60), 'site_content_history'),
      this.rows(this.db.from('site_downloads').select('platform, version, created_at').gte('created_at', new Date(Date.now() - 30 * 86400_000).toISOString()), 'site_downloads'),
    ]);
    const byKey: any = {};
    for (const k of CONTENT_KEYS) {
      const row: any = content.find((r: any) => r.key === k);
      byKey[k] = { published: { ...DEFAULT_CONTENT[k], ...(row?.published || {}) }, draft: row?.draft ?? null, version: row?.version ?? 0, published_at: row?.published_at ?? null };
    }
    const dl: Record<string, number> = { android: 0, windows: 0 };
    for (const d of downloads as any[]) dl[d.platform] = (dl[d.platform] || 0) + 1;
    return {
      content: byKey, releases, faq, messages, history,
      stats: { downloads_30d: dl, new_messages: (messages as any[]).filter((m) => m.status === 'new').length },
    };
  }

  async saveDraft(key: string, value: any, adminId: string) {
    const k = this.assertKey(key);
    const clean = cleanContent(k, value);
    const { error } = await this.db.from('site_content').upsert({ key: k, draft: clean, updated_by: adminId, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (error) throw new ServiceUnavailableException(`Enregistrement impossible : ${error.message}`);
    await this.audit.log({ user_id: adminId, action: 'site_draft_saved', entity_type: 'site_content', entity_id: k, changes: { value: clean } });
    return { key: k, draft: clean };
  }

  async publish(key: string, adminId: string) {
    const k = this.assertKey(key);
    const { data: row } = await this.db.from('site_content').select('*').eq('key', k).maybeSingle();
    if (!row?.draft) throw new BadRequestException("Il n'y a pas de brouillon à publier : enregistrez d'abord vos changements.");
    const version = (row.version || 0) + 1;
    const now = new Date().toISOString();
    const { error } = await this.db.from('site_content').update({ published: row.draft, draft: null, version, published_at: now, updated_by: adminId, updated_at: now }).eq('key', k);
    if (error) throw new ServiceUnavailableException(`Publication impossible : ${error.message}`);
    await this.db.from('site_content_history').insert({ key: k, version, value: row.draft, action: 'publish', changed_by: adminId });
    await this.audit.log({ user_id: adminId, action: 'site_published', entity_type: 'site_content', entity_id: k, changes: { old: row.published ?? null, new: row.draft, version } });
    this.bust();
    return { key: k, version, published: row.draft };
  }

  /** Retour à la version précédente : la version d'avant redevient la version publiée (le retour est lui-même gardé au journal). */
  async rollback(key: string, adminId: string) {
    const k = this.assertKey(key);
    const { data: row } = await this.db.from('site_content').select('*').eq('key', k).maybeSingle();
    if (!row || (row.version || 0) < 1) throw new BadRequestException('Aucune version précédente.');
    const { data: previous } = await this.db.from('site_content_history').select('value, version').eq('key', k).lt('version', row.version).order('version', { ascending: false }).limit(1).maybeSingle();
    const value = previous ? previous.value : DEFAULT_CONTENT[k];
    const version = row.version + 1;
    const now = new Date().toISOString();
    const { error } = await this.db.from('site_content').update({ published: value, draft: null, version, published_at: now, updated_by: adminId, updated_at: now }).eq('key', k);
    if (error) throw new ServiceUnavailableException(`Retour arrière impossible : ${error.message}`);
    await this.db.from('site_content_history').insert({ key: k, version, value, action: 'rollback', changed_by: adminId });
    await this.audit.log({ user_id: adminId, action: 'site_rolled_back', entity_type: 'site_content', entity_id: k, changes: { old: row.published ?? null, new: value, version } });
    this.bust();
    return { key: k, version, published: value };
  }

  /** Aperçu : le site tel qu'il serait avec tous les brouillons publiés. */
  async preview() {
    const base: any = await this.publicData();
    const rows = await this.rows(this.db.from('site_content').select('key, draft'), 'site_content');
    const draft = (k: ContentKey) => rows.find((r: any) => r.key === k)?.draft;
    return {
      ...base,
      stores: draft('stores') ?? base.stores,
      availability: draft('availability') ? { ...draft('availability'), exchange: base.availability.exchange } : base.availability,
      banner: draft('banner') ? (draft('banner').message ? draft('banner') : null) : base.banner,
      services: draft('status') ?? base.services,
      texts: draft('texts') ?? base.texts,
      company: draft('company') ?? base.company,
    };
  }

  // -- versions téléchargeables

  /** Télécharge le fichier une fois pour en calculer l'empreinte SHA-256 et la taille (adresses internes refusées). */
  async fingerprint(url: string): Promise<{ sha256: string; size: string }> {
    const u = new URL(url);
    try {
      const addrs = await lookup(u.hostname, { all: true });
      if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) throw new BadRequestException('Ce lien pointe vers une adresse interne : il est refusé.');
    } catch (e) {
      if (e instanceof BadRequestException) throw e;
      throw new BadRequestException("Le nom de domaine du lien est introuvable.");
    }
    let res: Response;
    try { res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(240_000) }); }
    catch { throw new BadRequestException("Le fichier n'a pas pu être téléchargé pour calculer son empreinte. Vérifiez le lien."); }
    if (!res.ok || !res.body) throw new BadRequestException(`Le lien ne donne pas le fichier (réponse ${res.status}).`);
    try {
      const finalHost = new URL(res.url || url).hostname;
      const addrs = await lookup(finalHost, { all: true });
      if (addrs.some((a) => isPrivateAddress(a.address))) throw new BadRequestException('Le lien redirige vers une adresse interne : il est refusé.');
    } catch (e) { if (e instanceof BadRequestException) throw e; }
    const hash = createHash('sha256');
    let bytes = 0;
    const reader = (res.body as any).getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_FILE_BYTES) { await reader.cancel(); throw new BadRequestException('Le fichier dépasse 600 Mo.'); }
      hash.update(value);
    }
    return { sha256: hash.digest('hex'), size: sizeLabel(bytes) };
  }

  async createRelease(input: any, adminId: string) {
    const r = cleanRelease(input);
    if (input.compute_hash !== false && (!r.sha256 || !r.size_label)) {
      const f = await this.fingerprint(r.url);
      r.sha256 = r.sha256 || f.sha256;
      r.size_label = r.size_label || f.size;
    }
    const published = input.published === true;
    const { data, error } = await this.db.from('site_releases').upsert({ ...r, published, created_by: adminId, updated_at: new Date().toISOString() }, { onConflict: 'platform,version' }).select().single();
    if (error) throw new ServiceUnavailableException(`Enregistrement impossible : ${error.message}`);
    await this.audit.log({ user_id: adminId, action: published ? 'site_release_published' : 'site_release_saved', entity_type: 'site_release', entity_id: data.id, changes: { platform: r.platform, version: r.version, url: r.url, sha256: r.sha256 } });
    this.bust();
    return data;
  }

  async setReleasePublished(id: string, published: boolean, adminId: string) {
    const { data, error } = await this.db.from('site_releases').update({ published, updated_at: new Date().toISOString() }).eq('id', id).select().single();
    if (error || !data) throw new NotFoundException('Version introuvable.');
    await this.audit.log({ user_id: adminId, action: published ? 'site_release_published' : 'site_release_unpublished', entity_type: 'site_release', entity_id: id, changes: { platform: data.platform, version: data.version } });
    this.bust();
    return data;
  }

  // -- FAQ

  async saveFaq(id: string | null, input: any, adminId: string) {
    const f = cleanFaq(input);
    const row = { ...f, updated_by: adminId, updated_at: new Date().toISOString() };
    const q = id ? this.db.from('site_faq').update(row).eq('id', id) : this.db.from('site_faq').insert(row);
    const { data, error } = await q.select().single();
    if (error || !data) throw new BadRequestException(id ? 'Question introuvable.' : `Enregistrement impossible : ${error?.message}`);
    await this.audit.log({ user_id: adminId, action: id ? 'site_faq_updated' : 'site_faq_created', entity_type: 'site_faq', entity_id: data.id, changes: { question: f.question } });
    return data;
  }

  async deleteFaq(id: string, adminId: string) {
    const { data } = await this.db.from('site_faq').delete().eq('id', id).select('question').maybeSingle();
    if (!data) throw new NotFoundException('Question introuvable.');
    await this.audit.log({ user_id: adminId, action: 'site_faq_deleted', entity_type: 'site_faq', entity_id: id, changes: { question: data.question } });
    return { ok: true };
  }

  // -- boîte de réception

  async updateMessage(id: string, input: { status?: string; note?: string }, adminId: string) {
    const patch: any = {};
    if (input.status !== undefined) {
      if (!['new', 'handled'].includes(input.status)) throw new BadRequestException('Statut invalide.');
      patch.status = input.status; patch.handled_by = adminId;
    }
    if (input.note !== undefined) patch.note = cleanText(input.note, 1000, 'La note') || null;
    const { data, error } = await this.db.from('site_messages').update(patch).eq('id', id).select().single();
    if (error || !data) throw new NotFoundException('Message introuvable.');
    return data;
  }
}
