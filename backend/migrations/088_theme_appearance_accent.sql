-- 088: the look an account picked becomes two choices instead of one: the appearance (paper, nightshift,
-- or the cream reference palette) and the accent worn with it. An account already on 'light' or
-- 'reference' keeps exactly what it had, so no screen changes for anyone who does not open the control.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_theme_check;
ALTER TABLE users ADD CONSTRAINT users_theme_check CHECK (theme IN ('light', 'dark', 'reference'));
ALTER TABLE users ADD COLUMN accent text NOT NULL DEFAULT 'steel' CHECK (accent IN ('steel', 'cobalt', 'clay'));
