export const PROVIDERS = ['telebirr', 'cbe', 'cbebirr', 'dashen', 'abyssinia'];

// Real adapters are written from real sample receipts (Phase 0).
// Each returns { status, amount, receiverAccount, receiverName, payerName, paidAt }, or null if not found.
// Throwing means "could not check", which becomes UNCONFIRMED.
const adapters = {};

// Development only: references starting with TEST are "real" payments of 500 ETB to the demo account.
function mock(reference) {
  if (!reference.startsWith('TEST')) return null;
  return { status: 'completed', amount: 500, receiverAccount: '2519****0000',
    receiverName: 'Demo Shop', payerName: 'Test Payer', paidAt: new Date().toISOString() };
}

export async function fetchReceipt(provider, reference) {
  if (process.env.MOCK_PROVIDERS === '1' && !process.env.VERCEL) return mock(reference);
  if (!adapters[provider]) throw new Error('No adapter yet');
  return adapters[provider](reference);
}
