-- AETHER MINE multi-account Gmail support (additive; preserves existing users/sessions)
CREATE TABLE IF NOT EXISTS publisher_account_emails (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_publisher_account_emails_email
  ON publisher_account_emails(email);
