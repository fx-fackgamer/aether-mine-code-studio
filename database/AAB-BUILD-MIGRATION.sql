-- AETHER MINE AAB Cloud Build tracking (additive; preserves all existing tables/data).
-- Run this once in Cloudflare D1: aether-mine-accounts.
CREATE TABLE IF NOT EXISTS aab_builds (
  build_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  game_slug TEXT NOT NULL,
  game_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued',
  release_url TEXT,
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_aab_builds_user_created
  ON aab_builds(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_aab_builds_status_updated
  ON aab_builds(status, updated_at DESC);
