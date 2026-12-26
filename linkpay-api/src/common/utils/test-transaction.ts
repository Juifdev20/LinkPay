/**
 * Payments made with the old simulated provider ("mock", removed on 21/10/2026) moved no real money. Every figure shown
 * to people (volume, commissions, counts, "spent") must leave them out: ScanLinkPay shows real money only.
 *
 * `payment_intents` is the embedded row of the transaction (an object, or a one-item array depending on how PostgREST
 * reads the link): select it with {@link TEST_FLAG_COLUMNS}.
 */
export const TEST_FLAG_COLUMNS = 'psp_reference, payment_intents(psp_provider)';

export function isTestTransaction(row: { psp_reference?: string | null; payment_intents?: any } | null | undefined): boolean {
  if (!row) return false;
  const intent = Array.isArray(row.payment_intents) ? row.payment_intents[0] : row.payment_intents;
  return intent?.psp_provider === 'mock' || String(row.psp_reference ?? '').toLowerCase().startsWith('mock');
}

/** Keeps the real-money rows only. */
export function realTransactions<T extends { psp_reference?: string | null; payment_intents?: any }>(rows: T[] | null | undefined): T[] {
  return (rows || []).filter((r) => !isTestTransaction(r));
}
