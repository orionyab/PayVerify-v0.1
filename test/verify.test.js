import test from 'node:test';
import assert from 'node:assert/strict';
import { verify } from '../server/verify.js';

const receipt = { status: 'completed', amount: 500, receiverAccount: '2519****0000', receiverName: 'Demo Shop', paidAt: new Date().toISOString() };
const merchant = { maxAgeHours: 24, accounts: [{ provider: 'telebirr', account_number: '251911000000', account_name: 'Demo Shop' }] };
function setup(r = receipt) {
  const used = new Set();
  return { merchant, fetchReceipt: async () => { if (r instanceof Error) throw r; return r; },
    store: { isClaimed: async (p, x) => used.has(p + x), claim: async (p, x) => !used.has(p + x) && !!used.add(p + x) } };
}
const input = { provider: 'telebirr', reference: 'ABC123', expectedAmount: 500 };
const check = async (r, expected) => assert.equal((await verify(input, setup(r))).verdict, expected);

test('genuine', () => check(receipt, 'VERIFIED'));
test('underpaid', () => check({ ...receipt, amount: 50 }, 'MISMATCH'));
test('wrong receiver', () => check({ ...receipt, receiverName: 'Someone' }, 'MISMATCH'));
test('old', () => check({ ...receipt, paidAt: '2020-01-01' }, 'MISMATCH'));
test('missing', () => check(null, 'NOT_FOUND'));
test('unreachable', () => check(new Error('down'), 'UNCONFIRMED'));
test('reuse, including simultaneous', async () => {
  const deps = setup();
  const both = await Promise.all([verify(input, deps), verify(input, deps)]);
  assert.deepEqual(both.map((x) => x.verdict).sort(), ['ALREADY_USED', 'VERIFIED']);
  assert.equal((await verify(input, deps)).verdict, 'ALREADY_USED');
});
