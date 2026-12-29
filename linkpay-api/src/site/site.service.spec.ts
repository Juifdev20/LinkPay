import { BadRequestException, NotFoundException } from '@nestjs/common';
import { createFakeSupabase, has } from '../test-utils/fake-supabase';
import { SiteService } from './site.service';

const audit = () => ({ log: jest.fn() }) as any;
const commissions = () => ({ calculateFeesPreview: jest.fn(async (amount: number) => ({ platform_fee_cents: Math.floor(amount * 0.025), total_cents: amount, net_cents: amount - Math.floor(amount * 0.025), commission_rule_id: 'r1' })) }) as any;

describe('SiteService', () => {
  it('serves the starting values when nothing is published: nothing is announced as available', async () => {
    const { service } = createFakeSupabase(() => ({ data: [] }));
    const svc = new SiteService(service, audit(), commissions());
    const d: any = await svc.publicData();
    expect(d.availability).toEqual({ card: false, autoWithdraw: false, exchange: false, physicalCard: false });
    expect(d.downloads).toEqual({ android: null, windows: null });
    expect(d.banner).toBeNull();
    expect(d.services).toEqual({ payments: 'ok', topups: 'ok', withdrawals: 'ok' });
  });

  it('shows the real prices and rule, and the exchange desk follows its own switch', async () => {
    const { service } = createFakeSupabase((q) => {
      if (q.target === 'subscription_prices') return { data: [{ currency: 'USD', price_month_cents: 2500 }] };
      if (q.target === 'subscription_settings') return { data: { trial_days: 30 } };
      if (q.target === 'commission_rules') return { data: { percent: '0.0250', min_cents: 5, max_cents: 10000 } };
      if (q.target === 'exchange_settings') return { data: { enabled: true } };
      if (q.target === 'platform_settings') return { data: { support_phone: '+243 812 345 678', support_whatsapp: null, support_email: 'aide@scanlinkpay.cd' } };
      if (q.target === 'site_releases') return { data: [{ platform: 'android', version: '1.0.0', release_date: '2026-12-26', size_label: '38 Mo', url: 'https://x.cd/a.apk', sha256: 'a'.repeat(64) }] };
      return { data: [] };
    });
    const d: any = await new SiteService(service, audit(), commissions()).publicData();
    expect(d.pricing).toEqual({ enterpriseMonthly: 25, enterpriseCurrency: 'USD', trialDays: 30, merchantPercent: 2.5, merchantMin: 0.05, merchantMax: 100 });
    expect(d.availability.exchange).toBe(true);
    expect(d.contacts).toEqual({ phone: '+243 812 345 678', whatsapp: '', email: 'aide@scanlinkpay.cd' });
    expect(d.downloads.android).toMatchObject({ version: '1.0.0', size: '38 Mo' });
  });

  it('refuses to publish without a draft', async () => {
    const { service } = createFakeSupabase((q) => (q.target === 'site_content' ? { data: { key: 'banner', published: null, draft: null, version: 0 } } : { data: [] }));
    await expect(new SiteService(service, audit(), commissions()).publish('banner', 'admin-1')).rejects.toThrow("pas de brouillon");
  });

  it('publishing moves the draft to published, raises the version and writes the audit', async () => {
    const a = audit();
    const { service, queries } = createFakeSupabase((q) => (q.target === 'site_content' && has(q, 'maybeSingle') ? { data: { key: 'banner', published: { message: '' }, draft: { message: 'Maintenance' }, version: 2 } } : { data: [] }));
    const r = await new SiteService(service, a, commissions()).publish('banner', 'admin-1');
    expect(r.version).toBe(3);
    const upd = queries.find((q) => q.target === 'site_content' && q.calls.some((c) => c.method === 'update'))!;
    expect(upd.calls.find((c) => c.method === 'update')!.args[0]).toMatchObject({ published: { message: 'Maintenance' }, draft: null, version: 3 });
    expect(queries.some((q) => q.target === 'site_content_history')).toBe(true);
    expect(a.log).toHaveBeenCalledWith(expect.objectContaining({ action: 'site_published', entity_id: 'banner' }));
  });

  it('refuses an unknown setting and a bad value before touching the database', async () => {
    const { service, queries } = createFakeSupabase(() => ({ data: [] }));
    const svc = new SiteService(service, audit(), commissions());
    await expect(svc.saveDraft('secret', {}, 'a')).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.saveDraft('stores', { googlePlay: 'http://non-securise.cd' }, 'a')).rejects.toThrow('https');
    expect(queries).toHaveLength(0);
  });

  it('rolls back to the previous published version', async () => {
    const { service, queries } = createFakeSupabase((q) => {
      if (q.target === 'site_content' && has(q, 'maybeSingle')) return { data: { key: 'status', published: { payments: 'down' }, version: 3 } };
      if (q.target === 'site_content_history' && has(q, 'maybeSingle')) return { data: { version: 2, value: { payments: 'ok', topups: 'ok', withdrawals: 'ok' } } };
      return { data: [] };
    });
    const r = await new SiteService(service, audit(), commissions()).rollback('status', 'admin-1');
    expect(r.version).toBe(4);
    expect(r.published).toEqual({ payments: 'ok', topups: 'ok', withdrawals: 'ok' });
    expect(queries.some((q) => q.target === 'site_content_history' && q.calls.some((c) => c.method === 'insert' && c.args[0].action === 'rollback'))).toBe(true);
  });

  it('a visitor message that fills the hidden field is dropped silently', async () => {
    const { service, queries } = createFakeSupabase(() => ({ data: [] }));
    await expect(new SiteService(service, audit(), commissions()).recordMessage({ website: 'http://spam', name: 'Bot', reach: 'bot@spam.com', message: 'achetez' })).resolves.toEqual({ ok: true });
    expect(queries).toHaveLength(0);
  });

  it('records a real message', async () => {
    const { service, queries } = createFakeSupabase(() => ({ data: null }));
    await new SiteService(service, audit(), commissions()).recordMessage({ kind: 'demo', name: 'Awa Kabila', reach: 'awa@exemple.cd', message: 'Une démonstration svp', sector: 'Électronique' });
    const ins = queries.find((q) => q.target === 'site_messages')!;
    expect(ins.calls.find((c) => c.method === 'insert')!.args[0]).toMatchObject({ kind: 'demo', name: 'Awa Kabila' });
  });

  it('the fees preview uses the active commission rules and checks its inputs', async () => {
    const c = commissions();
    const { service } = createFakeSupabase(() => ({ data: [] }));
    const svc = new SiteService(service, audit(), c);
    const r = await svc.feesPreview(10000, 'USD', 'MERCHANT_PAID');
    expect(c.calculateFeesPreview).toHaveBeenCalledWith(10000, 'USD', null, 'MERCHANT_PAID');
    expect(r).toMatchObject({ fee_cents: 250, net_cents: 9750 });
    await expect(svc.feesPreview(50, 'USD', 'MERCHANT_PAID')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.feesPreview(10000, 'EUR', 'MERCHANT_PAID')).rejects.toThrow('Devise invalide');
    await expect(svc.feesPreview(10000, 'USD', 'AUTRE')).rejects.toThrow('Modèle');
  });

  it('refuses a file link that points to the internal network', async () => {
    const { service } = createFakeSupabase(() => ({ data: [] }));
    await expect(new SiteService(service, audit(), commissions()).fingerprint('https://localhost/a.apk')).rejects.toThrow('adresse interne');
  });
});
