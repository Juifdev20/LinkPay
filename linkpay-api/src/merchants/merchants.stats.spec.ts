import { MerchantsService } from './merchants.service';
import { UsersService } from '../users/users.service';

// A minimal chainable stand-in for the Supabase client: awaiting a builder asks `answer`.
type Ctx = { table: string; select: string; head: boolean; filters: Record<string, any> };
function fakeClient(answer: (c: Ctx) => { data?: any; count?: number }) {
  return {
    from(table: string) {
      const ctx: Ctx = { table, select: '', head: false, filters: {} };
      const b: any = {
        select(sel: string, opts?: any) { ctx.select = sel; ctx.head = !!opts?.head; return b; },
        eq(k: string, v: any) { ctx.filters[k] = v; return b; },
        in(k: string, v: any) { ctx.filters[k] = v; return b; },
        gte(k: string, v: any) { ctx.filters[k] = v; return b; },
        then(res: any, rej: any) { return Promise.resolve(answer(ctx)).then(res, rej); },
      };
      return b;
    },
  };
}

const REAL = { amount_cents: 100, net_cents: 98, currency: 'USD', psp_reference: 'F1', payment_intents: { psp_provider: 'flexpaie' } };
const TEST = { amount_cents: 8000, net_cents: 7760, currency: 'USD', psp_reference: null, payment_intents: { psp_provider: 'mock' } };

describe('merchant statistics — real money only', () => {
  function service() {
    const client = fakeClient((c) => {
      const isTestCount = c.head && c.select.includes('payment_intents!inner');
      if (c.head) return { count: isTestCount ? 1 : 2 }; // 2 transactions, 1 of them simulated
      if (c.filters.status === 'SUCCESS' || Array.isArray(c.filters.status)) return { data: [REAL, TEST] };
      return { data: [] };
    });
    return new MerchantsService({ getClient: () => client } as any, {} as any, {} as any);
  }

  it('leaves simulated payments out of volume, commission base, pending and counts', async () => {
    const s: any = await service().getStatsForMerchantIds(['m1']);
    expect(s.volume).toEqual({ CDF: 0, USD: 100 });
    expect(s.net).toEqual({ CDF: 0, USD: 98 });
    expect(s.total_transactions).toBe(1);
    expect(s.today_volume).toEqual({ CDF: 0, USD: 100 });
    expect(s.pending).toEqual({ CDF: 0, USD: 100 });
    expect(s.pending_count).toBe(1);
  });

  it('a merchant with no store has empty, real figures', async () => {
    const s: any = await service().getStatsForMerchantIds([]);
    expect(s.volume).toEqual({ CDF: 0, USD: 0 });
    expect(s.total_transactions).toBe(0);
  });
});

describe('client statistics — real money only', () => {
  it('what a client "spent" and the number of payments ignore simulated ones', async () => {
    const client = fakeClient(() => ({ data: [REAL, TEST] }));
    const s = await new UsersService({ getClient: () => client } as any).getClientStats('u1');
    expect(s.spent).toEqual({ CDF: 0, USD: 100 });
    expect(s.total_payments).toBe(1);
  });
});
