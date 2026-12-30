-- AETHER MINE CRAFT Secure Game Build Control
-- Apply once to the existing Cloudflare D1 database bound as DB.
CREATE TABLE IF NOT EXISTS craft_builds (
  build_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('c','cpp')),
  project_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('preparing','queued','building','cancel_requested','ready','failed','cancelled')),
  github_run_id TEXT,
  run_url TEXT,
  conclusion TEXT,
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_craft_builds_user_created ON craft_builds(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_craft_builds_status_updated ON craft_builds(status, updated_at);
