-- 010: per-user notification mute switches (#48).
CREATE TABLE notification_mutes (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event text NOT NULL,
  PRIMARY KEY (user_id, event)
);
