-- AETHER MINE AAB About metadata migration
-- Run ONCE in Cloudflare D1 database: aether-mine-accounts
-- This extends the existing aab_builds table without deleting existing build records.

ALTER TABLE aab_builds ADD COLUMN application_id TEXT;
ALTER TABLE aab_builds ADD COLUMN version_code TEXT;
ALTER TABLE aab_builds ADD COLUMN version_name TEXT;
ALTER TABLE aab_builds ADD COLUMN manifest_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE aab_builds ADD COLUMN bundle_validated INTEGER NOT NULL DEFAULT 0;
