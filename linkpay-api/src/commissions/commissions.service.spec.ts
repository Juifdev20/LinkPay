import { CommissionsService } from './commissions.service';

/** 2.5 % commission, no fixed part: 59.00 USD → 1.47 USD platform fee (rounded down). */
const RULE = { id: 'rule-1', percent: '0.025', fixed_cents: 0, min_cents: null, max_cents: null };

describe('CommissionsService.calculateFees — the payer never pays more than the real commission', () => {
  const make = (rule: any = RULE) => {
    const service = new CommissionsService({} as any);
    jest.spyOn(service as any, 'getActiveRule').mockResolvedValue(rule);
    return service;
  };

  it('CUSTOMER_PAID on a whole amount: the payer pays the whole units of the commission, the cents go to the merchant', async () => {
    const fees = await make().calculateFees(5900, 'USD', 'm1', 'CUSTOMER_PAID');
    // 59.00 + 1.47 → the payer pays 60.00 (whole units, accepted by FlexPaie); the merchant bears the 0.47.
    expect(fees.total_cents).toBe(6000);
    expect(fees.platform_fee_cents).toBe(147); // ScanLinkPay's commission does not move
    expect(fees.net_cents).toBe(5900 - 47);
  });

  it('the 1 USD subscription: a 0.05 USD commission is no longer turned into 1 USD for the payer', async () => {
    const fees = await make({ ...RULE, min_cents: 5 }).calculateFees(100, 'USD', 'm1', 'CUSTOMER_PAID');
    expect(fees.total_cents).toBe(100); // was 200 (then 204 with FlexPaie's own fee)
    expect(fees.platform_fee_cents).toBe(5);
    expect(fees.net_cents).toBe(95);
  });

  it('SHARED on a whole amount: the payer half is rounded down, the merchant half takes the cents', async () => {
    const fees = await make().calculateFees(5900, 'USD', 'm1', 'SHARED');
    // Fee 147 → merchant 73, payer 74 → payer 0 (whole units), merchant 147.
    expect(fees.total_cents).toBe(5900);
    expect(fees.platform_fee_cents).toBe(147);
    expect(fees.net_cents).toBe(5900 - 147);
    const big = await make().calculateFees(100000, 'USD', 'm1', 'SHARED');
    // Fee 2500 → merchant 1250, payer 1250 → payer 1200, merchant 1300.
    expect(big.total_cents).toBe(101200);
    expect(big.net_cents).toBe(100000 - 1300);
  });

  it('MERCHANT_PAID: the payer pays exactly the amount, the merchant the commission — and no provider fee is held back', async () => {
    const fees = await make().calculateFees(5900, 'USD', 'm1', 'MERCHANT_PAID');
    expect(fees.total_cents).toBe(5900);
    expect(fees.platform_fee_cents).toBe(147);
    expect(fees.psp_fee_cents).toBe(0); // FlexPaie bills the payer its own fee
    expect(fees.net_cents).toBe(5900 - 147);
  });

  it('an amount that already has cents is left as it is (no rounding invented on top)', async () => {
    const fees = await make().calculateFees(5950, 'USD', 'm1', 'CUSTOMER_PAID');
    expect(fees.platform_fee_cents).toBe(148);
    expect(fees.total_cents).toBe(5950 + 148);
    expect(fees.net_cents).toBe(5950);
  });

  it('an already whole payer fee is passed on as it is', async () => {
    const fees = await make({ ...RULE, percent: '0', fixed_cents: 100 }).calculateFees(5900, 'USD', 'm1', 'CUSTOMER_PAID');
    expect(fees.platform_fee_cents).toBe(100);
    expect(fees.total_cents).toBe(6000);
    expect(fees.net_cents).toBe(5900);
  });
});

describe('CommissionsService — créer, activer, désactiver une règle', () => {
  /** A fake Supabase client that records what is written and answers `rows` for reads. */
  const fake = (opts: { rows?: any[]; insertError?: string } = {}) => {
    const calls: any[] = [];
    const chain = (table: string): any => {
      const state: any = { table, filters: [] as any[] };
      const api: any = new Proxy({}, {
        get: (_t, prop: string) => {
          if (prop === 'then') return (res: any) => res({ error: null }); // `await query` on an update
          return (...args: any[]) => {
            if (prop === 'insert') { state.insert = args[0]; calls.push(state); }
            if (prop === 'update') { state.update = args[0]; calls.push(state); }
            if (['eq', 'neq', 'is'].includes(prop)) state.filters.push([prop, ...args]);
            if (prop === 'single') {
              if (state.insert) return Promise.resolve(opts.insertError ? { data: null, error: { message: opts.insertError } } : { data: { id: 'new', ...state.insert }, error: null });
              return Promise.resolve({ data: { id: 'r1', applies_to: 'all', target_id: null, currency: 'CDF' }, error: null });
            }
            if (prop === 'limit') return Promise.resolve({ data: opts.rows ?? [], error: null });
            return api;
          };
        },
      });
      return api;
    };
    return { calls, service: new CommissionsService({ getClient: () => ({ from: chain }) } as any) };
  };

  const base = { name: 'Standard', percent: '0.025' };

  it('refuse un pourcentage mal écrit, trop grand ou négatif, avec un message clair', async () => {
    const { service } = fake();
    await expect(service.createRule({ ...base, percent: 'abc' }, 'u1')).rejects.toThrow('pourcentage est invalide');
    await expect(service.createRule({ ...base, percent: '-1' }, 'u1')).rejects.toThrow('pourcentage est invalide');
    await expect(service.createRule({ ...base, percent: '2.5' }, 'u1')).rejects.toThrow('dépasser 50 %'); // 250 %: 2.5 typed instead of 0.025
  });

  it('refuse un nom vide, un minimum au-dessus du maximum et une règle qui ne rapporte rien', async () => {
    const { service } = fake();
    await expect(service.createRule({ ...base, name: '  ' }, 'u1')).rejects.toThrow('nom');
    await expect(service.createRule({ ...base, min_cents: 500, max_cents: 100 }, 'u1')).rejects.toThrow('minimum ne peut pas dépasser');
    await expect(service.createRule({ ...base, percent: '0' }, 'u1')).rejects.toThrow('ne rapporterait rien');
    await expect(service.createRule({ ...base, fixed_cents: -5 }, 'u1')).rejects.toThrow('positif');
  });

  it('accepte « 0,025 » avec une virgule et enregistre 4 décimales', async () => {
    const { service, calls } = fake();
    await service.createRule({ ...base, percent: '0,025', min_cents: 500 }, 'u1');
    const insert = calls.find((c) => c.insert).insert;
    expect(insert.percent).toBe('0.0250');
    expect(insert.min_cents).toBe(500);
    expect(insert.currency).toBe('CDF');
    expect(insert.version).toBe(1);
  });

  it("la nouvelle règle désactive les autres règles actives de la même devise (une seule en vigueur)", async () => {
    const { service, calls } = fake({ rows: [{ version: 3 }] });
    await service.createRule({ ...base, currency: 'USD' }, 'u1');
    expect(calls.find((c) => c.insert).insert.version).toBe(4);
    const off = calls.find((c) => c.update);
    expect(off.update.is_active).toBe(false);
    expect(off.filters).toEqual(expect.arrayContaining([['eq', 'currency', 'USD'], ['eq', 'is_active', true], ['neq', 'id', 'new'], ['is', 'target_id', null]]));
  });

  it("une erreur de la base est dite clairement (pas d'erreur muette)", async () => {
    const { service } = fake({ insertError: 'value too large' });
    await expect(service.createRule(base, 'u1')).rejects.toThrow("n'a pas pu être enregistrée");
  });

  it('réactiver une règle la remet en vigueur et éteint les autres de la même devise', async () => {
    const { service, calls } = fake();
    const rule = await service.activateRule('r1');
    expect(rule.id).toBe('r1');
    const [on, off] = calls.filter((c) => c.update);
    expect(on.update.is_active).toBe(true);
    expect(on.update.valid_until).toBeNull();
    expect(off.update.is_active).toBe(false);
    expect(off.filters).toEqual(expect.arrayContaining([['neq', 'id', 'r1']]));
  });
});
