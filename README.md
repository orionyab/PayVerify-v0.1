# PayVerify

## Run locally
1. `npm install`
2. Create a PostgreSQL database, then `psql "$DATABASE_URL" -f server/schema.sql`
3. `cp .env.example .env` and edit it
4. `npm run api` in one terminal, `npm run dev` in another
5. With MOCK_PROVIDERS=1: Telebirr, reference TEST001, amount 500 gives Verified. Submit again for Already used.

## Phase 0: can we reach the receipts?
From a connection in Ethiopia: `npm run probe -- "<real receipt link>"`
From Vercel: set PROBE_KEY, then POST {"url":"<link>"} to /api/probe with header x-probe-key.
Saved files in samples/ hold personal data. Do not commit them.

## Not built yet
Real provider adapters, login and merchant setup, history screen, link/QR/screenshot entry, rate limits.
Verification is switched off on Vercel until login exists.
