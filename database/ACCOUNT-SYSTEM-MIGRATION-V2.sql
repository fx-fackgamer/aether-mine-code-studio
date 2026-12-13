-- AETHER MINE Account + AETHER PLAY Report/Reply additive migration
-- Run this against the existing aether-mine-accounts D1 database.
-- Existing users, sessions, email_tokens and legacy aether_play_reports are preserved.

CREATE TABLE IF NOT EXISTS aether_play_reports_v2 (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  game_name TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_ap_reports_user_created
  ON aether_play_reports_v2(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ap_reports_status_created
  ON aether_play_reports_v2(status, created_at DESC);

CREATE TABLE IF NOT EXISTS aether_play_replies (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL UNIQUE,
  owner_user_id TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (report_id) REFERENCES aether_play_reports_v2(id) ON DELETE CASCADE,
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_ap_replies_report
  ON aether_play_replies(report_id);

CREATE TABLE IF NOT EXISTS aether_play_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  report_id TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TEXT NOT NULL,
  read_at TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (report_id) REFERENCES aether_play_reports_v2(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_ap_notifications_user_created
  ON aether_play_notifications(user_id, read_at, created_at DESC);
