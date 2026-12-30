-- Cloudflare D1 initial schema for skiresortscompare
-- Run in Cloudflare Dashboard (D1 > Console) or via:
--   npx wrangler d1 execute skiresortscompare-db --remote --file=migrations/0001_init.sql

-- 1. 雪場新優惠／班次異動訂閱（內頁 NotifyForm -> POST /api/subscribe）
CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  resort_slug TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  unsubscribed_at TEXT,
  UNIQUE(email, resort_slug)
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_resort
  ON subscriptions(resort_slug, unsubscribed_at);

-- 2. 首頁許願雪場（首頁 ResortRequestForm -> POST /api/request-resort）
CREATE TABLE IF NOT EXISTS resort_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  resort_name TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  UNIQUE(email, resort_name)
);

CREATE INDEX IF NOT EXISTS idx_resort_requests_status
  ON resort_requests(status, created_at);
