-- Suggestions #45/#38/#22/#23: single-session opt-in, chat mentions,
-- a waiting reason on the current stage, and quiet hours / snooze.
--
-- Single-session is per account and off by default: the same person signs in
-- on web and mobile, so enforcing it for everyone would sign them out of one
-- every time they use the other. Turning it on ends the other sessions at
-- once, and every later sign-in ends the previous one.
ALTER TABLE users ADD COLUMN IF NOT EXISTS single_session boolean NOT NULL DEFAULT false;

-- Who a chat message names. The row is the mention; the notification is a
-- separate fan-out, so a muted mention still shows on the message.
CREATE TABLE IF NOT EXISTS chat_message_mentions (
  message_id uuid NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (message_id, user_id)
);
CREATE INDEX IF NOT EXISTS chat_message_mentions_user_idx ON chat_message_mentions (user_id);

-- Why the paper waits at this stage, written by the person holding it.
-- It lives on the step instance, so it clears itself when the stage moves:
-- the next stage starts with no reason until its holder writes one.
ALTER TABLE step_instances ADD COLUMN IF NOT EXISTS waiting_reason text
  CHECK (waiting_reason IS NULL OR char_length(waiting_reason) BETWEEN 1 AND 500);
ALTER TABLE step_instances ADD COLUMN IF NOT EXISTS waiting_reason_by uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE step_instances ADD COLUMN IF NOT EXISTS waiting_reason_at timestamptz;

-- Quiet hours: a daily window in the account's own time zone during which
-- push and the realtime ping are held back (the notification row itself is
-- still stored and listed). Snooze is the same hold until one moment.
-- start_minute/end_minute are minutes after local midnight; a window whose
-- end is not after its start crosses midnight (22:00-07:00).
CREATE TABLE IF NOT EXISTS notification_quiet_hours (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  start_minute int NOT NULL DEFAULT 1320 CHECK (start_minute BETWEEN 0 AND 1439),
  end_minute int NOT NULL DEFAULT 420 CHECK (end_minute BETWEEN 0 AND 1439),
  time_zone text NOT NULL DEFAULT 'UTC' CHECK (char_length(time_zone) BETWEEN 1 AND 64),
  snoozed_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Same row-security treatment as migrations 115-117.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['chat_message_mentions', 'notification_quiet_hours'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO flow_app', t);
    EXECUTE format('DROP POLICY IF EXISTS flow_app_all ON public.%I', t);
    EXECUTE format('CREATE POLICY flow_app_all ON public.%I FOR ALL TO flow_app USING (true) WITH CHECK (true)', t);
    EXECUTE format('DROP POLICY IF EXISTS flow_context_required ON public.%I', t);
    EXECUTE format($p$CREATE POLICY flow_context_required ON public.%I AS RESTRICTIVE
      USING (coalesce(current_setting('app.user_id', true), '') <> ''
             OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
      WITH CHECK (coalesce(current_setting('app.user_id', true), '') <> ''
             OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))$p$, t);
  END LOOP;
END $$;
