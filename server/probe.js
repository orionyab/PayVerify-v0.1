const ALLOWED = ['transactioninfo.ethiotelecom.et', 'apps.cbe.com.et', 'mbreciept.cbe.com.et', 'cs.bankofabyssinia.com',
  // Add the CBE Birr and Dashen hosts once you have seen them on real receipts.
];
export async function probe(input) {
  const url = new URL(input);
  if (url.protocol !== 'https:' || !ALLOWED.includes(url.hostname)) throw new Error('Host not allowed: ' + url.hostname);
  const started = Date.now();
  const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
  const body = Buffer.from(await res.arrayBuffer());
  return { status: res.status, type: res.headers.get('content-type'), ms: Date.now() - started, body };
}
