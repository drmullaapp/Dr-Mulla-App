-- ============================================================
-- Migration 0002: Row Level Security policies
-- Run AFTER 0001_initial_schema.sql
-- Safe to re-run: DROP POLICY IF EXISTS before each CREATE POLICY
-- ============================================================

-- ── Enable RLS on all tables ─────────────────────────────────
ALTER TABLE user_profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_threads   ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs         ENABLE ROW LEVEL SECURITY;

-- ── Helper: get current user's roles ─────────────────────────
CREATE OR REPLACE FUNCTION current_user_roles()
RETURNS TEXT[] AS $$
  SELECT COALESCE(ARRAY_AGG(role::TEXT), '{}')
  FROM user_roles
  WHERE user_id = auth.uid()
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- ── Helper: role check ────────────────────────────────────────
CREATE OR REPLACE FUNCTION has_role(check_role TEXT)
RETURNS BOOLEAN AS $$
  SELECT check_role = ANY(current_user_roles())
$$ LANGUAGE SQL STABLE;

-- ── user_profiles ────────────────────────────────────────────
DROP POLICY IF EXISTS "users_view_own_profile"     ON user_profiles;
DROP POLICY IF EXISTS "admins_view_all_profiles"   ON user_profiles;
DROP POLICY IF EXISTS "users_update_own_profile"   ON user_profiles;
DROP POLICY IF EXISTS "service_role_profiles"      ON user_profiles;

CREATE POLICY "users_view_own_profile"
  ON user_profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "admins_view_all_profiles"
  ON user_profiles FOR SELECT
  USING (has_role('admin'));

CREATE POLICY "users_update_own_profile"
  ON user_profiles FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "service_role_profiles"
  ON user_profiles FOR ALL
  USING (auth.role() = 'service_role');

-- ── user_roles ───────────────────────────────────────────────
DROP POLICY IF EXISTS "users_view_own_roles"     ON user_roles;
DROP POLICY IF EXISTS "admins_manage_roles"      ON user_roles;
DROP POLICY IF EXISTS "service_role_roles"       ON user_roles;

CREATE POLICY "users_view_own_roles"
  ON user_roles FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "admins_manage_roles"
  ON user_roles FOR ALL
  USING (has_role('admin'));

CREATE POLICY "service_role_roles"
  ON user_roles FOR ALL
  USING (auth.role() = 'service_role');

-- ── chat_conversations ───────────────────────────────────────
DROP POLICY IF EXISTS "users_own_conversations"        ON chat_conversations;
DROP POLICY IF EXISTS "clinical_staff_view_chats"      ON chat_conversations;
DROP POLICY IF EXISTS "service_role_conversations"     ON chat_conversations;

CREATE POLICY "users_own_conversations"
  ON chat_conversations FOR ALL
  USING (user_id = auth.uid() OR user_id IS NULL);

CREATE POLICY "clinical_staff_view_chats"
  ON chat_conversations FOR SELECT
  USING (has_role('admin') OR has_role('doctor') OR has_role('staff'));

CREATE POLICY "service_role_conversations"
  ON chat_conversations FOR ALL
  USING (auth.role() = 'service_role');

-- ── whatsapp_threads ─────────────────────────────────────────
DROP POLICY IF EXISTS "staff_view_threads"         ON whatsapp_threads;
DROP POLICY IF EXISTS "patients_own_thread"        ON whatsapp_threads;
DROP POLICY IF EXISTS "service_role_threads"       ON whatsapp_threads;

CREATE POLICY "staff_view_threads"
  ON whatsapp_threads FOR SELECT
  USING (has_role('admin') OR has_role('doctor') OR has_role('staff'));

CREATE POLICY "patients_own_thread"
  ON whatsapp_threads FOR SELECT
  USING (patient_id = auth.uid());

CREATE POLICY "service_role_threads"
  ON whatsapp_threads FOR ALL
  USING (auth.role() = 'service_role');

-- ── audit_logs ───────────────────────────────────────────────
DROP POLICY IF EXISTS "admins_view_all_logs"   ON audit_logs;
DROP POLICY IF EXISTS "users_view_own_logs"    ON audit_logs;
DROP POLICY IF EXISTS "service_role_insert"    ON audit_logs;

CREATE POLICY "admins_view_all_logs"
  ON audit_logs FOR SELECT
  USING (has_role('admin'));

CREATE POLICY "users_view_own_logs"
  ON audit_logs FOR SELECT
  USING (user_id = auth.uid());

-- Audit logs are insert-only via service_role (never from the client)
CREATE POLICY "service_role_insert"
  ON audit_logs FOR INSERT
  WITH CHECK (auth.role() = 'service_role');
