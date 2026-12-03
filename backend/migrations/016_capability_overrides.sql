-- Per-user capability overrides on top of position roles: an explicit allow or deny for one capability.
CREATE TABLE user_capabilities (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  capability text NOT NULL CHECK (length(capability) <= 60),
  effect text NOT NULL CHECK (effect IN ('allow', 'deny')),
  set_by uuid NOT NULL REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, capability)
);
