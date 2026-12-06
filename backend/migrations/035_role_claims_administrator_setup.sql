-- Single-instance role claims, the Administrator role, account deletion status, and the
-- first-run setup code table.
--
-- Existing databases: current holders of critical roles are backfilled as claims (earliest
-- account per scope wins; any older duplicates keep their role row but block nothing new).
-- No data is removed.

-- The role-code CHECK lists come from migration 032 (not editable), so they are replaced here.
ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_code_check;
ALTER TABLE roles ADD CONSTRAINT roles_code_check CHECK (code IN (
  'standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant',
  'accounts_supervisor', 'accounts_manager', 'finance_manager', 'treasury_manager',
  'treasury_officer', 'cfo', 'gm', 'purchasing_manager', 'purchasing_officer', 'system_admin',
  'administrator'));

ALTER TABLE workflow_steps DROP CONSTRAINT IF EXISTS workflow_steps_role_code_check;
ALTER TABLE workflow_steps ADD CONSTRAINT workflow_steps_role_code_check CHECK (role_code IN (
  'standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant',
  'accounts_supervisor', 'accounts_manager', 'finance_manager', 'treasury_manager',
  'treasury_officer', 'cfo', 'gm', 'purchasing_manager', 'purchasing_officer', 'system_admin',
  'administrator'));

-- Account deletion is a third status; login already refuses anything that is not 'active'.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_status_check;
ALTER TABLE users ADD CONSTRAINT users_status_check CHECK (status IN ('active', 'disabled', 'deleted'));

INSERT INTO roles (code, name_en, name_ar) VALUES ('administrator', 'Administrator', 'المشرف العام')
ON CONFLICT (code) DO NOTHING;

-- One row per claim of a critical role. The partial unique indexes are the race-safe lock:
-- two simultaneous claims for the same scope can never both commit.
CREATE TABLE role_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_code text NOT NULL REFERENCES roles(code),
  user_id uuid NOT NULL REFERENCES users(id),
  site_id uuid REFERENCES sites(id),
  department_id uuid REFERENCES departments(id),
  claimed_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX role_claims_global_uq ON role_claims (role_code)
  WHERE role_code IN ('cfo', 'gm', 'finance_manager', 'treasury_manager', 'accounts_manager', 'purchasing_manager', 'administrator');
CREATE UNIQUE INDEX role_claims_factory_uq ON role_claims (role_code, site_id)
  WHERE role_code = 'factory_manager';
CREATE UNIQUE INDEX role_claims_department_uq ON role_claims (role_code, department_id)
  WHERE role_code = 'dept_manager';

-- Backfill: whoever already holds a critical role keeps it as a claim.
INSERT INTO role_claims (role_code, user_id)
SELECT r.code, x.user_id FROM roles r
JOIN LATERAL (
  SELECT ur.user_id FROM user_roles ur JOIN users u ON u.id = ur.user_id
  WHERE ur.role_id = r.id AND u.status <> 'deleted'
  ORDER BY u.created_at, u.id LIMIT 1
) x ON true
WHERE r.code IN ('cfo', 'gm', 'finance_manager', 'treasury_manager', 'accounts_manager', 'purchasing_manager', 'administrator');

INSERT INTO role_claims (role_code, user_id, site_id)
SELECT 'factory_manager', x.user_id, x.site_id FROM (
  SELECT DISTINCT ON (us.site_id) us.site_id, ur.user_id, u.created_at, u.id AS uid
  FROM user_roles ur
  JOIN roles r ON r.id = ur.role_id AND r.code = 'factory_manager'
  JOIN users u ON u.id = ur.user_id AND u.status <> 'deleted'
  JOIN user_sites us ON us.user_id = ur.user_id
  ORDER BY us.site_id, u.created_at, u.id
) x;

INSERT INTO role_claims (role_code, user_id, department_id)
SELECT 'dept_manager', x.user_id, x.department_id FROM (
  SELECT DISTINCT ON (u.department_id) u.department_id, ur.user_id, u.created_at, u.id AS uid
  FROM user_roles ur
  JOIN roles r ON r.id = ur.role_id AND r.code = 'dept_manager'
  JOIN users u ON u.id = ur.user_id AND u.status <> 'deleted'
  WHERE u.department_id IS NOT NULL
  ORDER BY u.department_id, u.created_at, u.id
) x;

-- The one-time Administrator setup code. Only the hash is stored; the plaintext is printed
-- to the API log once when it is generated.
CREATE TABLE setup_code (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  consumed_at timestamptz
);
