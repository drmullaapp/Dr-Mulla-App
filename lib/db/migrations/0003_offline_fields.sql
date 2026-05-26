-- ── Migration 0003: add offline-sync metadata columns ──────────────────────
--
-- Run this in Supabase Dashboard → SQL Editor.
--
-- New columns on every write-capable table:
--   device_id   — which client device last wrote this row
--   sync_status — server-side state: 'synced' (default), 'conflict'
--   deleted_at  — soft-delete timestamp (NULL = active record)
--
-- Also adds created_at to whatsapp_threads (was missing).
-- All new columns are nullable / have defaults so existing rows are unaffected.

-- ── whatsapp_threads ─────────────────────────────────────────────────────────

ALTER TABLE whatsapp_threads
  ADD COLUMN IF NOT EXISTS created_at   TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS device_id    TEXT,
  ADD COLUMN IF NOT EXISTS sync_status  TEXT NOT NULL DEFAULT 'synced';

-- Useful query indexes
CREATE INDEX IF NOT EXISTS idx_whatsapp_threads_sync_status
  ON whatsapp_threads (sync_status);

CREATE INDEX IF NOT EXISTS idx_whatsapp_threads_device_id
  ON whatsapp_threads (device_id);

CREATE INDEX IF NOT EXISTS idx_whatsapp_threads_deleted_at
  ON whatsapp_threads (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- ── chat_conversations ────────────────────────────────────────────────────────

ALTER TABLE chat_conversations
  ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS device_id    TEXT,
  ADD COLUMN IF NOT EXISTS sync_status  TEXT NOT NULL DEFAULT 'synced';

CREATE INDEX IF NOT EXISTS idx_chat_conversations_sync_status
  ON chat_conversations (sync_status);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_device_id
  ON chat_conversations (device_id);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_deleted_at
  ON chat_conversations (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- ── user_profiles ─────────────────────────────────────────────────────────────

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS deleted_at   TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS device_id    TEXT,
  ADD COLUMN IF NOT EXISTS sync_status  TEXT NOT NULL DEFAULT 'synced';

CREATE INDEX IF NOT EXISTS idx_user_profiles_sync_status
  ON user_profiles (sync_status);

CREATE INDEX IF NOT EXISTS idx_user_profiles_deleted_at
  ON user_profiles (deleted_at)
  WHERE deleted_at IS NOT NULL;

-- ── Conflict-detection helper ─────────────────────────────────────────────────
--
-- Tag rows written by a device as 'conflict' when the server detects that
-- another device wrote a newer updated_at for the same record.
-- (Optional: implement in application logic instead.)
--
-- CREATE OR REPLACE FUNCTION detect_sync_conflict()
-- RETURNS TRIGGER AS $$
-- BEGIN
--   IF OLD.updated_at IS NOT NULL
--      AND NEW.updated_at IS NOT NULL
--      AND OLD.updated_at > NEW.updated_at THEN
--     NEW.sync_status := 'conflict';
--   ELSE
--     NEW.sync_status := 'synced';
--   END IF;
--   RETURN NEW;
-- END;
-- $$ LANGUAGE plpgsql;
