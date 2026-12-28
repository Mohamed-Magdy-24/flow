-- 126: demo tenant toggle for #51.
--
-- The in-app demo data slice created marked demo drafts in the admin's own
-- real location. A demo tenant is one clearly marked demo location (site
-- code DEMO, is_demo) a top approver turns on and off: while it is on, demo
-- drafts are created there instead of in a real location, and only the
-- people who turned it on are assigned to it. No demo accounts are created,
-- so there is no extra sign-in surface. Turning it off removes the demo
-- drafts, unassigns everyone and deactivates the location; the row stays
-- (inactive) because audit entries reference it and the audit log is
-- append-only. The marker keeps the demo location out of the configuration
-- file (#59), so it can never travel to another installation as a real
-- factory, and it stops the toggle from ever adopting a real location that
-- happens to carry the code DEMO.
ALTER TABLE sites ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS sites_demo_idx ON sites (id) WHERE is_demo;
COMMENT ON COLUMN sites.is_demo IS 'Demo tenant (#51): created by the demo-data toggle, never exported in a configuration file.';

-- Demo drafts are marked on the paper itself, not in its form payload:
-- the payload validator is strict, so a {demo: true} payload key was
-- refused for every type and no demo draft could ever be created.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS documents_demo_idx ON documents (creator_id) WHERE is_demo;
COMMENT ON COLUMN documents.is_demo IS 'Demo paper (#51): created by the demo-data action, removable in one action.';
