import { isTestTransaction, realTransactions, TEST_FLAG_COLUMNS } from './test-transaction';

describe('simulated ("mock") payments are never real money', () => {
  it('recognises the removed provider, whatever the shape of the embedded row', () => {
    expect(isTestTransaction({ payment_intents: { psp_provider: 'mock' } })).toBe(true);
    expect(isTestTransaction({ payment_intents: [{ psp_provider: 'mock' }] })).toBe(true);
    expect(isTestTransaction({ psp_reference: 'MOCK_1' })).toBe(true);
  });

  it('keeps FlexPaie, wallet and till payments', () => {
    expect(isTestTransaction({ payment_intents: { psp_provider: 'flexpaie' } })).toBe(false);
    expect(isTestTransaction({ payment_intents: { psp_provider: 'wallet' } })).toBe(false);
    expect(isTestTransaction({ payment_intents: null, psp_reference: null })).toBe(false);
    expect(isTestTransaction(undefined)).toBe(false);
  });

  it('realTransactions drops the tests and tolerates no rows', () => {
    const rows = [{ id: 1, payment_intents: { psp_provider: 'flexpaie' } }, { id: 2, payment_intents: { psp_provider: 'mock' } }];
    expect(realTransactions(rows).map((r) => r.id)).toEqual([1]);
    expect(realTransactions(null)).toEqual([]);
  });

  it('the columns to select carry both the intent provider and the PSP reference', () => {
    expect(TEST_FLAG_COLUMNS).toContain('payment_intents(psp_provider)');
    expect(TEST_FLAG_COLUMNS).toContain('psp_reference');
  });
});
