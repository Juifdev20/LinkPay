import { AdminService, isTestTransaction } from './admin.service';

// A minimal chainable stand-in for the Supabase client: every call returns the builder, awaiting it asks `answer`.
type Ctx = { table: string; select: string; head: boolean; filters: Record<string, any> };
function fakeClient(answer: (c: Ctx) => { data?: any; count?: number; error?: any }) {
  return {
    from(table: string) {
      const ctx: Ctx = { table, select: '', head: false, filters: {} };
      const b: any = {
        select(sel: string, opts?: any) { ctx.select = sel; ctx.head = !!opts?.head; return b; },
        eq(k: string, v: any) { ctx.filters[k] = v; return b; },
        gte(k: string, v: any) { ctx.filters[k] = v; return b; },
        order() { return b; },
        range() { return b; },
        not() { return b; },
        then(res: any, rej: any) { return Promise.resolve(answer(ctx)).then(res, rej); },
      };
      return b;
    },
  };
}

describe('isTestTransaction', () => {
  it('a payment made with the removed "mock" provider is a test, whatever the shape of the embedded row', () => {
    expect(isTestTransaction({ payment_intents: { psp_provider: 'mock' } })).toBe(true);
    expect(isTestTransaction({ payment_intents: [{ psp_provider: 'mock' }] })).toBe(true);
    expect(isTestTransaction({ psp_reference: 'MOCK_123' })).toBe(true);
  });
  it('real providers, wallet payments and sales without an intent are real money', () => {
    expect(isTestTransaction({ payment_intents: { psp_provider: 'flexpaie' } })).toBe(false);
    expect(isTestTransaction({ payment_intents: { psp_provider: 'wallet' } })).toBe(false);
    expect(isTestTransaction({ payment_intents: null, psp_reference: null })).toBe(false);
    expect(isTestTransaction(null)).toBe(false);
  });
});

describe('AdminService.getDashboardStats — real money only', () => {
  const rows = [
    { amount_cents: 5000, net_cents: 4875, currency: 'USD', psp_reference: 'F1', payment_intents: { psp_provider: 'flexpaie' } },
    { amount_cents: 8100, net_cents: 7779, currency: 'USD', psp_reference: null, payment_intents: { psp_provider: 'mock' } },
  ];
  function service() {
    const client = fakeClient((c) => {
      if (c.table === 'transactions' && c.head && c.select.includes('payment_intents!inner')) return { count: 1 };
      if (c.table === 'transactions' && c.head) return { count: 2 };
      if (c.table === 'transactions') return { data: rows };
      return { count: 0, data: [] };
    });
    return new AdminService({ getClient: () => client } as any);
  }

  it('leaves simulated payments out of the volume, the commission and the transaction count, and reports them apart', async () => {
    const s = await service().getDashboardStats();
    expect(s.volume).toEqual({ CDF: 0, USD: 5000 });
    expect(s.commission).toEqual({ CDF: 0, USD: 125 });
    expect(s.total_transactions).toBe(1);
    expect(s.test_transactions).toBe(1);
    expect(s.test_volume).toEqual({ CDF: 0, USD: 8100 });
  });
});

describe('AdminService.listTransactions', () => {
  it('lists each payment with the commission the platform kept and a test flag', async () => {
    const client = fakeClient(() => ({
      count: 2,
      data: [
        { id: 'a', reference: 'R1', status: 'SUCCESS', currency: 'USD', amount_cents: 5000, net_cents: 4875, psp_reference: 'F1', created_at: '2026-12-01', merchant: { name: 'Boutique A' }, payment_intents: { psp_provider: 'flexpaie' } },
        { id: 'b', reference: 'R2', status: 'SUCCESS', currency: 'USD', amount_cents: 8100, net_cents: 7779, psp_reference: null, created_at: '2026-11-20', merchant: [{ name: 'Boutique B' }], payment_intents: [{ psp_provider: 'mock' }] },
      ],
    }));
    const out = await new AdminService({ getClient: () => client } as any).listTransactions({ page: 1, limit: 50 });
    expect(out.total).toBe(2);
    expect(out.data[0]).toMatchObject({ reference: 'R1', commission_cents: 125, is_test: false, psp_provider: 'flexpaie', merchant_name: 'Boutique A' });
    expect(out.data[1]).toMatchObject({ reference: 'R2', commission_cents: 321, is_test: true, psp_provider: 'mock', merchant_name: 'Boutique B' });
  });

  it('turns a database error into an error, not an empty list', async () => {
    const client = fakeClient(() => ({ error: { message: 'boom' } }));
    await expect(new AdminService({ getClient: () => client } as any).listTransactions()).rejects.toThrow(/boom/);
  });
});
