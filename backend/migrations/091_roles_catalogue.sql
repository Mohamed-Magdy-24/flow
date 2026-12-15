-- 090: the role catalogue becomes data.
--
-- Until now the sixteen position roles lived in code (domain/roles.ts): the list itself, the
-- all-factories set, the site-wide-view set, the top-approver set, which roles are claimed and
-- at what scope, which are offered at sign-up, and which only the Administrator may grant.
-- Grants were data; roles were not, so adding a role meant a code change and a migration.
--
-- From here the roles table carries those semantics as flags, role_capabilities carries each
-- role's default capability bundle (the same defaults migration 068 wrote as generated
-- access_rules), and an administrator creates and edits roles from the settings screen.
-- The sixteen existing roles are seeded below with exactly the flags the code gave them, so
-- nothing visible changes: all_sites = CFO/GM/Administrator, top_approver = CFO/GM,
-- site_wide_view = the twelve SITE_WIDE_VIEW_ROLES plus Factory Manager (viewScopes always
-- treated the Factory Manager as site-wide too; the flag now says so in one place).
--
-- The enumerated role-code CHECK lists (032/035/068) are replaced by a code-format check plus
-- foreign keys to roles(code): a role code is valid because a catalogue row exists, not
-- because code enumerated it. The claim unique indexes (035) named the claimed roles; they
-- are replaced by shape-based indexes (one claim per role globally, per factory, or per
-- department), which cover claimed roles the catalogue defines later.

ALTER TABLE roles
  ADD COLUMN is_system        boolean NOT NULL DEFAULT false,
  ADD COLUMN active           boolean NOT NULL DEFAULT true,
  ADD COLUMN all_sites        boolean NOT NULL DEFAULT false,
  ADD COLUMN site_wide_view   boolean NOT NULL DEFAULT false,
  ADD COLUMN top_approver     boolean NOT NULL DEFAULT false,
  ADD COLUMN admin_grant_only boolean NOT NULL DEFAULT false,
  ADD COLUMN signup_offered   boolean NOT NULL DEFAULT false,
  ADD COLUMN is_default       boolean NOT NULL DEFAULT false,
  ADD COLUMN claim_scope      text NOT NULL DEFAULT 'none'
    CHECK (claim_scope IN ('none', 'global', 'factory', 'department')),
  ADD COLUMN sort_order       int NOT NULL DEFAULT 100,
  ADD COLUMN created_by       uuid REFERENCES users(id),
  ADD COLUMN created_at       timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN updated_at       timestamptz NOT NULL DEFAULT now();

-- The sixteen roles the code defined, with the semantics the code gave them. On an existing
-- installation the rows already exist (seeded at startup); the flags and names are set here.
-- On a fresh installation this is the seed: startup no longer inserts roles.
INSERT INTO roles (code, name_en, name_ar, is_system, all_sites, site_wide_view, top_approver,
                   admin_grant_only, signup_offered, is_default, claim_scope, sort_order)
VALUES
  ('standard_user',       'Standard User',       'مستخدم',               true, false, false, false, false, true,  true,  'none',       10),
  ('dept_manager',        'Department Manager',  'مدير القسم',           true, false, false, false, false, true,  false, 'department', 20),
  ('factory_manager',     'Factory Manager',     'مدير المصنع',          true, false, true,  false, false, true,  false, 'factory',    30),
  ('accounts_admin',      'Accounts Admin',      'أدمن الحسابات',        true, false, true,  false, false, false, false, 'none',       40),
  ('accountant',          'Accountant',          'محاسب',                true, false, true,  false, false, false, false, 'none',       50),
  ('accounts_supervisor', 'Accounts Supervisor', 'مشرف الحسابات',        true, false, true,  false, false, false, false, 'none',       60),
  ('accounts_manager',    'Accounts Manager',    'مدير الحسابات',        true, false, true,  false, false, true,  false, 'global',     70),
  ('finance_manager',     'Finance Manager',     'المدير المالي',        true, false, true,  false, false, true,  false, 'global',     80),
  ('treasury_manager',    'Treasury Manager',    'مدير الخزينة',         true, false, true,  false, false, true,  false, 'global',     90),
  ('treasury_officer',    'Treasury Officer',    'مسؤول الخزينة',        true, false, true,  false, false, false, false, 'none',       100),
  ('cfo',                 'CFO',                 'المدير المالي التنفيذي', true, true,  true,  true,  true,  true,  false, 'global',     110),
  ('gm',                  'General Manager',     'المدير العام',         true, true,  true,  true,  true,  true,  false, 'global',     120),
  ('purchasing_manager',  'Purchasing Manager',  'مدير المشتريات',       true, false, true,  false, false, true,  false, 'global',     130),
  ('purchasing_officer',  'Purchasing Officer',  'مسؤول مشتريات',        true, false, true,  false, false, false, false, 'none',       140),
  ('system_admin',        'System Admin',        'مسؤول النظام',         true, false, false, false, false, false, false, 'none',       150),
  ('administrator',       'Administrator',       'المشرف العام',         true, true,  true,  false, true,  true,  false, 'global',     160)
ON CONFLICT (code) DO UPDATE SET
  name_en = EXCLUDED.name_en, name_ar = EXCLUDED.name_ar, is_system = true,
  all_sites = EXCLUDED.all_sites, site_wide_view = EXCLUDED.site_wide_view,
  top_approver = EXCLUDED.top_approver, admin_grant_only = EXCLUDED.admin_grant_only,
  signup_offered = EXCLUDED.signup_offered, is_default = EXCLUDED.is_default,
  claim_scope = EXCLUDED.claim_scope, sort_order = EXCLUDED.sort_order, updated_at = now();

-- One default role at most: the one a new account gets when none is named.
CREATE UNIQUE INDEX roles_one_default_idx ON roles (is_default) WHERE is_default;

-- Each role's default capability bundle. Enforcement still reads access_rules; this table is
-- the catalogue the settings screen edits, and the role service rewrites the generated
-- cap:* rules from it in the same transaction as any bundle change.
CREATE TABLE role_capabilities (
  role_code  text NOT NULL REFERENCES roles(code) ON UPDATE CASCADE ON DELETE CASCADE,
  capability text NOT NULL CHECK (length(capability) BETWEEN 1 AND 60),
  PRIMARY KEY (role_code, capability)
);

-- The bundles as they stand: exactly the generated capability rules migrations 068-089 wrote.
INSERT INTO role_capabilities (role_code, capability)
SELECT subject_role_code, action FROM access_rules
WHERE origin = 'generated' AND subject_kind = 'role' AND code LIKE 'cap:%'
ON CONFLICT DO NOTHING;

-- Role codes are catalogue rows now, not an enumerated set. Keep only the shape rule, and
-- let foreign keys carry existence.
ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_code_check;
ALTER TABLE roles ADD CONSTRAINT roles_code_format CHECK (code ~ '^[a-z][a-z0-9_]{1,59}$');

ALTER TABLE workflow_steps DROP CONSTRAINT IF EXISTS workflow_steps_role_code_check;
ALTER TABLE workflow_steps ADD CONSTRAINT workflow_steps_role_code_fk
  FOREIGN KEY (role_code) REFERENCES roles(code) ON UPDATE CASCADE;

ALTER TABLE access_rules DROP CONSTRAINT IF EXISTS access_rules_role_code_check;
ALTER TABLE access_rules ADD CONSTRAINT access_rules_role_code_fk
  FOREIGN KEY (subject_role_code) REFERENCES roles(code) ON UPDATE CASCADE;

-- Claim uniqueness by shape instead of by named role, so a claimed role created later is
-- locked the same way. Existing claims already satisfy these (035's indexes were stricter
-- per named role, with the same shapes).
DROP INDEX IF EXISTS role_claims_global_uq;
DROP INDEX IF EXISTS role_claims_factory_uq;
DROP INDEX IF EXISTS role_claims_department_uq;
CREATE UNIQUE INDEX role_claims_global_uq ON role_claims (role_code)
  WHERE site_id IS NULL AND department_id IS NULL;
CREATE UNIQUE INDEX role_claims_factory_uq ON role_claims (role_code, site_id)
  WHERE site_id IS NOT NULL;
CREATE UNIQUE INDEX role_claims_department_uq ON role_claims (role_code, department_id)
  WHERE department_id IS NOT NULL;
