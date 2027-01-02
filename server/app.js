import express from 'express';
import pg from 'pg';
import { verify } from './verify.js';
import { fetchReceipt, PROVIDERS } from './providers.js';
import { probe } from './probe.js';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });

// Accepts a bare reference, or an official Telebirr receipt link. The link is only parsed, never fetched.
function fromLink(provider, input) {
  const m = /^https:\/\/transactioninfo\.ethiotelecom\.et\/receipt\/([A-Za-z0-9]+)\/?$/.exec(input);
  return m && provider === 'telebirr' ? m[1] : input;
}

export const app = express();
app.use(express.json({ limit: '10kb' }));

// Phase 0: test from Vercel whether a receipt page is reachable.
app.post('/api/probe', async (req, res) => {
  if (!process.env.PROBE_KEY || req.get('x-probe-key') !== process.env.PROBE_KEY) return res.sendStatus(404);
  try { const { body, ...info } = await probe(req.body?.url); res.json({ ...info, length: body.length }); }
  catch (e) { res.status(502).json({ error: e.cause?.code || e.message }); }
});

app.post('/api/verifications', async (req, res) => {
  // There is no login yet, so this must not run on the public site.
  if (process.env.VERCEL_ENV) return res.status(503).json({ error: 'Login is not built yet.' });
  const provider = req.body?.provider;
  const reference = fromLink(provider, String(req.body?.reference ?? '').trim()).toUpperCase();
  const expectedAmount = Number(req.body?.expectedAmount);
  if (!PROVIDERS.includes(provider) || !/^[A-Z0-9]{6,30}$/.test(reference) || !(expectedAmount > 0 && expectedAmount < 1e9))
    return res.status(400).json({ error: 'Check the provider, reference and amount.' });
  try {
    const id = Number(process.env.DEMO_MERCHANT_ID);
    const m = (await pool.query('SELECT * FROM merchants WHERE id=$1', [id])).rows[0];
    const accounts = (await pool.query('SELECT * FROM receiving_accounts WHERE merchant_id=$1 AND active', [id])).rows;
    const store = {
      isClaimed: async (p, r) => (await pool.query('SELECT 1 FROM claims WHERE provider=$1 AND reference=$2', [p, r])).rowCount > 0,
      // The primary key makes this safe when two requests arrive at once.
      claim: async (p, r, x) => (await pool.query(
        'INSERT INTO claims VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING', [p, r, id, x.amount, x.paidAt])).rowCount === 1,
    };
    const out = await verify({ provider, reference, expectedAmount },
      { fetchReceipt, store, merchant: { accounts, maxAgeHours: m.max_receipt_age_hours } });
    await pool.query('INSERT INTO verifications (merchant_id,provider,reference,expected_amount,verdict,reason) VALUES ($1,$2,$3,$4,$5,$6)',
      [id, provider, reference, expectedAmount, out.verdict, out.reason]);
    res.json(out);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Could not complete the check. Do not treat this payment as verified.' });
  }
});

// No login yet, so these only work on your own computer.
const localOnly = (req, res, next) => process.env.VERCEL_ENV ? res.sendStatus(404) : next();
const merchantId = () => Number(process.env.DEMO_MERCHANT_ID);
const send = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Request failed.' }); }
};

app.get('/api/verifications', localOnly, send(async (req, res) => {
  res.json((await pool.query('SELECT id,provider,reference,expected_amount,verdict,created_at FROM verifications WHERE merchant_id=$1 ORDER BY id DESC LIMIT 50', [merchantId()])).rows);
}));

app.get('/api/accounts', localOnly, send(async (req, res) => {
  res.json((await pool.query('SELECT id,provider,account_number,account_name FROM receiving_accounts WHERE merchant_id=$1 AND active ORDER BY id', [merchantId()])).rows);
}));

app.post('/api/accounts', localOnly, send(async (req, res) => {
  const provider = req.body?.provider;
  const number = String(req.body?.number ?? '').replace(/\s/g, '');
  const name = String(req.body?.name ?? '').trim();
  if (!PROVIDERS.includes(provider) || !/^\d{6,20}$/.test(number) || !name || name.length > 100)
    return res.status(400).json({ error: 'Check the provider, account number and name.' });
  await pool.query('INSERT INTO receiving_accounts (merchant_id,provider,account_number,account_name) VALUES ($1,$2,$3,$4)', [merchantId(), provider, number, name]);
  res.status(201).json({ ok: true });
}));

app.delete('/api/accounts/:id', localOnly, send(async (req, res) => {
  await pool.query('UPDATE receiving_accounts SET active=false WHERE id=$1 AND merchant_id=$2', [Number(req.params.id) || 0, merchantId()]);
  res.json({ ok: true });
}));