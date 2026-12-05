-- Role codes are an enumerated set in the code (ROLE in domain/roles.ts, typed as RoleCode for
-- workflow steps). The database enforces the same set. Status columns already carry CHECK
-- constraints from earlier migrations (documents, users, access_requests, step_instances).
ALTER TABLE roles ADD CONSTRAINT roles_code_check CHECK (code IN (
  'standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant',
  'accounts_supervisor', 'accounts_manager', 'finance_manager', 'treasury_manager',
  'treasury_officer', 'cfo', 'gm', 'purchasing_manager', 'purchasing_officer', 'system_admin'));

ALTER TABLE workflow_steps ADD CONSTRAINT workflow_steps_role_code_check CHECK (role_code IN (
  'standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant',
  'accounts_supervisor', 'accounts_manager', 'finance_manager', 'treasury_manager',
  'treasury_officer', 'cfo', 'gm', 'purchasing_manager', 'purchasing_officer', 'system_admin'));
