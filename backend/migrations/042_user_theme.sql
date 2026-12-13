-- 042: the look each account picked, applied everywhere that account signs in.
ALTER TABLE users ADD COLUMN theme text NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'reference'));
