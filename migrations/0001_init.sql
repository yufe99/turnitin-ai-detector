-- AI Detector: the tables the site's own Worker writes.
-- The free per-paragraph reading runs in the visitor's browser and stores nothing.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  provider TEXT,
  provider_id TEXT,
  tier TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  tier TEXT NOT NULL,
  amount_usd INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL,
  provider_order TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT,
  path TEXT,
  props TEXT,
  occurred_at TEXT,
  sid TEXT
);

CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events (occurred_at);

CREATE TABLE IF NOT EXISTS deep_reads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  score INTEGER NOT NULL,
  paragraphs TEXT NOT NULL DEFAULT '[]'
);

CREATE INDEX IF NOT EXISTS deep_reads_user ON deep_reads (user_id, created_at);

CREATE TABLE IF NOT EXISTS usage_counters (
  user_id TEXT PRIMARY KEY,
  window_start TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);
