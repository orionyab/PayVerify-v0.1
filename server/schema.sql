CREATE TABLE
  merchants (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    max_receipt_age_hours INT NOT NULL DEFAULT 24
  );

CREATE TABLE
  receiving_accounts (
    id SERIAL PRIMARY KEY,
    merchant_id INT NOT NULL REFERENCES merchants,
    provider TEXT NOT NULL,
    account_number TEXT NOT NULL,
    account_name TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true
  );

CREATE TABLE
  verifications (
    id SERIAL PRIMARY KEY,
    merchant_id INT NOT NULL REFERENCES merchants,
    provider TEXT NOT NULL,
    reference TEXT NOT NULL,
    expected_amount NUMERIC(14, 2) NOT NULL,
    verdict TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now ()
  );

CREATE TABLE
  claims (
    provider TEXT NOT NULL,
    reference TEXT NOT NULL,
    merchant_id INT NOT NULL REFERENCES merchants,
    paid_amount NUMERIC(14, 2) NOT NULL,
    paid_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (provider, reference)
  );

-- Demo data: replace with your own account
INSERT INTO
  merchants (name)
VALUES
  ('Demo shop');

INSERT INTO
  receiving_accounts (
    merchant_id,
    provider,
    account_number,
    account_name
  )
VALUES
  (1, 'telebirr', '251911000000', 'Demo Shop');