import express from 'express';
import pg from 'pg';
import { verify } from './verify.js';
import { fetchReceipt, PROVIDERS } from './providers.js';
import { probe } from './probe.js';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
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
  const reference = String(req.body?.reference ?? '').trim().toUpperCase();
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
