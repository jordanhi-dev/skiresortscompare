-- Add per-subscription random token for one-click email unsubscribe links
-- Run in Cloudflare Dashboard (D1 > Console) on skiresortscompare-db
ALTER TABLE subscriptions ADD COLUMN unsubscribe_token TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_token
  ON subscriptions(unsubscribe_token);
