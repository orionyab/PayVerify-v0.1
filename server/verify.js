const clean = (s) => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const cents = (n) => Math.round(Number(n) * 100);

// Masked numbers like 2519****0000 must match on every visible digit, and the name must match too.
export function sameAccount(receipt, account) {
  const shown = String(receipt.receiverAccount ?? '').replace(/\s/g, '');
  if (!/^[\d*]+$/.test(shown) || shown.replace(/\*/g, '').length < 4) return false;
  const pattern = new RegExp('^' + shown.replace(/\*+/g, '\\d*') + '$');
  return pattern.test(account.account_number) && clean(receipt.receiverName) === clean(account.account_name);
}

export async function verify({ provider, reference, expectedAmount }, { fetchReceipt, store, merchant, now = Date.now() }) {
  const result = (verdict, reason, receipt) => ({ verdict, reason, receipt });
  if (await store.isClaimed(provider, reference)) return result('ALREADY_USED', 'This reference was accepted before.');

  let r;
  try { r = await fetchReceipt(provider, reference); }
  catch { return result('UNCONFIRMED', 'The provider could not be checked. Look at your own account before handing over goods.'); }
  if (r === null) return result('NOT_FOUND', 'The provider has no payment with this reference. Check for a typing error.');

  const paidAt = Date.parse(r.paidAt);
  if (!r.status || !(Number(r.amount) > 0) || Number.isNaN(paidAt))
    return result('UNCONFIRMED', 'The official receipt could not be read.');
  if (r.status !== 'completed') return result('NOT_FOUND', 'This payment did not complete.');
  if (!merchant.accounts.some((a) => a.provider === provider && sameAccount(r, a)))
    return result('MISMATCH', 'The money did not go to your account.', r);
  if (cents(r.amount) < cents(expectedAmount)) return result('MISMATCH', `Only ${r.amount} ETB was paid.`, r);
  if (now - paidAt > merchant.maxAgeHours * 3600e3) return result('MISMATCH', 'This payment is too old.', r);

  if (!(await store.claim(provider, reference, r))) return result('ALREADY_USED', 'This reference was accepted before.');
  const extra = cents(r.amount) - cents(expectedAmount);
  return result('VERIFIED', extra > 0 ? `Paid ${(extra / 100).toFixed(2)} ETB more than expected.` : 'Payment confirmed.', r);
}
