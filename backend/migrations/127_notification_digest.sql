-- Suggestion #23 (digest): opt-in batching of non-urgent push/realtime.
-- digest_minutes = 0 keeps today's immediate delivery. When set, a
-- non-urgent notification's push is held until the next local boundary
-- (hourly / 4-hourly / 12-hourly in the account's time zone) so a burst
-- arrives together; the notification row is always stored and listed at
-- once, and a paper awaiting this person's decision (awaiting_action) or
-- an escalation (step_escalated) is never batched. Quiet hours and snooze
-- still apply on top (the later hold wins).
ALTER TABLE notification_quiet_hours
  ADD COLUMN IF NOT EXISTS digest_minutes int NOT NULL DEFAULT 0
  CHECK (digest_minutes IN (0, 60, 240, 720));
