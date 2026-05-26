-- ============================================================
-- Migration 0001: Initial schema
-- Run this in your Supabase SQL editor (Dashboard → SQL Editor)
-- Safe to re-run: all statements use IF NOT EXISTS
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Role enum ────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('admin', 'doctor', 'staff', 'patient');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── user_profiles ────────────────────────────────────────────
-- Extends Supabase auth.users. Created automatically on first login
-- via a Supabase Auth trigger (see after INSERT trigger below).
CREATE TABLE IF NOT EXISTS user_profiles (
  id          UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT        NOT NULL,
  full_name   TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── user_roles ───────────────────────────────────────────────
-- Supports multiple roles per user (e.g. a user can be both doctor + admin).
-- All role grants must reference a user_profile row.
CREATE TABLE IF NOT EXISTS user_roles (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID        NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  role        user_role   NOT NULL,
  granted_by  UUID        REFERENCES user_profiles(id),
  granted_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, role)
);

-- ── whatsapp_threads ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS whatsapp_threads (
  phone       TEXT        PRIMARY KEY,
  messages    JSONB       NOT NULL DEFAULT '[]',
  patient_id  UUID        REFERENCES user_profiles(id),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── chat_conversations ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS chat_conversations (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID        REFERENCES user_profiles(id),
  title       TEXT,
  messages    JSONB       NOT NULL DEFAULT '[]',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── audit_logs ───────────────────────────────────────────────
-- Append-only. Never UPDATE or DELETE rows in this table.
CREATE TABLE IF NOT EXISTS audit_logs (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id       UUID        REFERENCES user_profiles(id),
  action        TEXT        NOT NULL,
  resource_type TEXT,
  resource_id   TEXT,
  metadata      JSONB,
  ip_address    TEXT,
  user_agent    TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── updated_at trigger ───────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS user_profiles_updated_at ON user_profiles;
CREATE TRIGGER user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS chat_conversations_updated_at ON chat_conversations;
CREATE TRIGGER chat_conversations_updated_at
  BEFORE UPDATE ON chat_conversations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS whatsapp_threads_updated_at ON whatsapp_threads;
CREATE TRIGGER whatsapp_threads_updated_at
  BEFORE UPDATE ON whatsapp_threads
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── Auto-create user_profile on signup ───────────────────────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO user_profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
