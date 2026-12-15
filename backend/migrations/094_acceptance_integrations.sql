-- 094: Navision auth modes, the Navision archive view, and the Tax Portal screen.
--
-- A NAV source used to carry one sealed secret sent as a Bearer token, which
-- matches no NAV credential type: a Windows-credential instance wants NTLM
-- with the Windows username and password, a NavUserPassword instance wants
-- Basic with the username and the web-service access key as the password.
-- So a source now names its auth mode and username; the sealed secret is the
-- password / access key / token that mode needs. Existing sources keep
-- 'bearer', which is what they were saved as.
--
-- The archive field names say which record fields the Navision archive view
-- reads as a paper's title, date and type. They are configuration because
-- every NAV page names its fields its own way; empty means the view falls
-- back to the common names and then to the record key.

ALTER TABLE integration_sources
  ADD COLUMN IF NOT EXISTS auth_mode text NOT NULL DEFAULT 'bearer'
    CHECK (auth_mode IN ('none', 'bearer', 'basic', 'ntlm')),
  ADD COLUMN IF NOT EXISTS auth_username text,
  ADD COLUMN IF NOT EXISTS auth_domain text,
  ADD COLUMN IF NOT EXISTS archive_title_field text,
  ADD COLUMN IF NOT EXISTS archive_date_field text,
  ADD COLUMN IF NOT EXISTS archive_type_field text;

-- A Tax Portal connection belongs to one person and one company: the portal
-- user they sign in with, sealed, and the company the portal answered with.
-- Two accountants, or one accountant for two companies, hold separate rows;
-- nobody reads another person's row, and the password is never returned.
CREATE TABLE IF NOT EXISTS portal_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  site_id uuid REFERENCES sites(id),
  environment text NOT NULL DEFAULT 'production'
    CHECK (environment IN ('preproduction', 'production')),
  username text NOT NULL,
  secret_cipher text NOT NULL,
  company_name text,
  tax_registration_no text,
  last_checked_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portal_connections_owner_idx
  ON portal_connections (owner_user_id, created_at);
-- One row per person, company and portal user: reconnecting updates the row
-- instead of piling up duplicates with stale passwords.
CREATE UNIQUE INDEX IF NOT EXISTS portal_connections_owner_company_idx
  ON portal_connections (
    owner_user_id,
    environment,
    COALESCE(tax_registration_no, ''),
    lower(username)
  );
