-- His section on the Navision link: one server address, several Navision companies on it, and
-- different people reaching different ones.
--
-- Navision is the authority on access. A person's own sign-in is what the server answers their
-- account may open (navision_company_reach), and an administrator's assignment can only narrow
-- that list (navision_company_assignments). The effective list is reach ∩ assignments, so an
-- assignment made by mistake never shows a company the person's own account cannot open, and a
-- person with no assignment sees none.
CREATE TABLE IF NOT EXISTS navision_companies (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  name           text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  discovered_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (integration_id, name)
);

-- The server's own answer for one person: written only by that person's sign-in, replaced whole.
CREATE TABLE IF NOT EXISTS navision_company_reach (
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES navision_companies(id) ON DELETE CASCADE,
  reached_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, company_id)
);

-- The administrator's narrowing: which of the companies that person may see.
CREATE TABLE IF NOT EXISTS navision_company_assignments (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id  uuid NOT NULL REFERENCES navision_companies(id) ON DELETE CASCADE,
  assigned_by uuid NULL REFERENCES users(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, company_id)
);

CREATE INDEX IF NOT EXISTS navision_companies_integration_idx ON navision_companies (integration_id, name);
