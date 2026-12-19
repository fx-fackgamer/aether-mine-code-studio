-- AETHER MINE: Firebase email identity mapping for multi-account support.
-- One Firebase UID per verified email; many AETHER MINE accounts may map to that email
-- through publisher_account_emails. Existing users/sessions/account rows are untouched.
CREATE TABLE IF NOT EXISTS firebase_email_identities (
  email TEXT PRIMARY KEY,
  firebase_uid TEXT NOT NULL UNIQUE,
  refresh_token_ciphertext TEXT NOT NULL,
  verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_firebase_email_identities_uid
  ON firebase_email_identities(firebase_uid);
