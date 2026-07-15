import pg from "pg";

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS applications (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company       TEXT NOT NULL,
  role          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'saved',
  link          TEXT NOT NULL DEFAULT '',
  location      TEXT NOT NULL DEFAULT '',
  notes         TEXT NOT NULL DEFAULT '',
  listing_id    TEXT,
  stage_history JSONB NOT NULL DEFAULT '[]',
  applied_date  DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id);

CREATE TABLE IF NOT EXISTS review_items (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL DEFAULT 'general',
  url           TEXT NOT NULL DEFAULT '',
  notes         TEXT NOT NULL DEFAULT '',
  ease_factor   REAL NOT NULL DEFAULT 2.5,
  interval_days INTEGER NOT NULL DEFAULT 0,
  repetitions   INTEGER NOT NULL DEFAULT 0,
  due_date      DATE NOT NULL DEFAULT CURRENT_DATE,
  last_reviewed TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_review_items_user_due ON review_items(user_id, due_date);

CREATE TABLE IF NOT EXISTS feed_listings (
  id          TEXT PRIMARY KEY,
  source      TEXT NOT NULL,
  company     TEXT NOT NULL,
  title       TEXT NOT NULL,
  locations   TEXT NOT NULL DEFAULT '',
  url         TEXT NOT NULL DEFAULT '',
  season      TEXT NOT NULL DEFAULT '',
  sponsorship TEXT NOT NULL DEFAULT '',
  active      BOOLEAN NOT NULL DEFAULT true,
  posted_at   TIMESTAMPTZ,
  fetched_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_feed_listings_source ON feed_listings(source);
CREATE INDEX IF NOT EXISTS idx_feed_listings_posted ON feed_listings(posted_at DESC);

CREATE TABLE IF NOT EXISTS feed_meta (
  source       TEXT PRIMARY KEY,
  last_fetched TIMESTAMPTZ NOT NULL,
  last_count   INTEGER NOT NULL DEFAULT 0,
  last_error   TEXT
);
`;

export async function initDb(retries = 10) {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(SCHEMA);
      console.log("Database schema ready");
      return;
    } catch (err) {
      if (attempt >= retries) throw err;
      console.log(`DB not ready (attempt ${attempt}/${retries}): ${err.message}`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}
