-- CloudWise PostgreSQL Schema (compatible with Neon Free & Supabase Free)
-- The app also executes CREATE TABLE IF NOT EXISTS automatically on startup.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  workload JSONB NOT NULL,
  estimate JSONB NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'guest',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scenarios_created_at
  ON scenarios (created_at DESC);
