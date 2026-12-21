-- AETHER MINE V1.3: Independent per-account email verification
-- Run once in the Cloudflare D1 database: aether-mine-accounts
CREATE TABLE IF NOT EXISTS account_email_verifications (
  verification_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempt_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  verified_at TEXT,
  cancelled_at TEXT,
  FOREIGN KEY (account_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_account_email_verifications_account_created
  ON account_email_verifications(account_id, created_at);
CREATE INDEX IF NOT EXISTS idx_account_email_verifications_email_created
  ON account_email_verifications(email, created_at);
CREATE INDEX IF NOT EXISTS idx_account_email_verifications_status_expiry
  ON account_email_verifications(status, expires_at);
