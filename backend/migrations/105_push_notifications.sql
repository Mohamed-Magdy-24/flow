-- 105: outside-app push notifications (FCM for mobile, Web Push for browsers).
--
-- A notification row stays the single source of truth: NotificationRepository.insertMany
-- fans each stored notification out to one push_deliveries row per registered device of the
-- recipient, in the same transaction, so a rolled-back paper change can never ping a phone
-- and a committed one always queues its push. The dispatcher claims due deliveries with
-- SKIP LOCKED under a lease, retries with backoff, and dead-letters after the last attempt.
--
-- Device credentials are never stored in the clear: `sealed` is the FCM registration token,
-- or the Web Push endpoint plus its p256dh/auth keys, sealed with IntegrationSecret
-- (AES-256-GCM). `fingerprint` is the SHA-256 of the token/endpoint, so the same device
-- re-registering updates its one row and unregistering needs no plaintext lookup.

CREATE TABLE push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('fcm', 'webpush')),
  fingerprint text NOT NULL UNIQUE CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  sealed text NOT NULL,
  platform text CHECK (platform IS NULL OR char_length(platform) <= 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX push_subscriptions_user_idx ON push_subscriptions (user_id);

CREATE TABLE push_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES push_subscriptions(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('fcm', 'webpush')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sending', 'sent', 'dead', 'expired')),
  attempts int NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz,
  lease_token uuid,
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 200),
  sent_at timestamptz,
  -- Hard cap whatever the configured TTL: a push older than a week is noise, never sent.
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notification_id, subscription_id)
);

-- The claim scan: due work first, oldest first.
CREATE INDEX push_deliveries_due_idx ON push_deliveries (status, next_attempt_at)
  WHERE status IN ('pending', 'sending');
CREATE INDEX push_deliveries_subscription_idx ON push_deliveries (subscription_id);
CREATE INDEX push_deliveries_notification_idx ON push_deliveries (notification_id);

-- Same least-privilege shape as the rest of the schema (104): RLS on, one permissive
-- policy for the application role; every other role sees nothing. The role check keeps
-- this migration runnable on a database where 104's role has not been created yet —
-- there the tables are still RLS-enabled and only the owner can reach them.
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_deliveries ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'flow_app') THEN
    CREATE POLICY flow_app_all ON push_subscriptions
      FOR ALL TO flow_app USING (true) WITH CHECK (true);
    CREATE POLICY flow_app_all ON push_deliveries
      FOR ALL TO flow_app USING (true) WITH CHECK (true);
  END IF;
END $$;
