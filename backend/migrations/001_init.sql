CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]{1,8}$'),
  name_en text NOT NULL,
  name_ar text NOT NULL,
  address text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id uuid NOT NULL REFERENCES sites(id),
  name_en text NOT NULL,
  name_ar text NOT NULL,
  manager_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  department_id uuid REFERENCES departments(id),
  default_site_id uuid REFERENCES sites(id),
  locale text NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'ar')),
  password_hash text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  failed_logins int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE departments
  ADD CONSTRAINT departments_manager_fk FOREIGN KEY (manager_user_id) REFERENCES users(id);

CREATE TABLE user_sites (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES sites(id),
  is_default boolean NOT NULL DEFAULT false,
  assigned_by uuid REFERENCES users(id),
  PRIMARY KEY (user_id, site_id)
);

CREATE TABLE roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ar text NOT NULL
);

CREATE TABLE user_roles (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id),
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  terminal_state text NOT NULL CHECK (terminal_state IN ('APPROVED', 'AT_PURCHASING')),
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE workflow_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  step_no int NOT NULL CHECK (step_no > 0),
  role_code text NOT NULL,
  resolver text NOT NULL CHECK (resolver IN ('creator_department_manager', 'creator_factory_manager', 'fixed_role')),
  action_kind text NOT NULL CHECK (action_kind IN ('approve', 'receive_and_approve')),
  UNIQUE (workflow_id, step_no)
);

CREATE TABLE document_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name_en text NOT NULL,
  name_ar text NOT NULL,
  numbering_prefix text NOT NULL,
  workflow_id uuid NOT NULL REFERENCES workflows(id),
  creator_roles text[] NOT NULL,
  form_schema jsonb NOT NULL,
  enabled boolean NOT NULL DEFAULT true
);

CREATE TABLE numbering_counters (
  doc_type_id uuid NOT NULL REFERENCES document_types(id),
  year int NOT NULL,
  site_id uuid NOT NULL REFERENCES sites(id),
  last_value int NOT NULL DEFAULT 0,
  PRIMARY KEY (doc_type_id, year, site_id)
);

CREATE TABLE documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type_id uuid NOT NULL REFERENCES document_types(id),
  workflow_id uuid NOT NULL REFERENCES workflows(id),
  number text UNIQUE,
  site_id uuid NOT NULL REFERENCES sites(id),
  department_id uuid REFERENCES departments(id),
  creator_id uuid NOT NULL REFERENCES users(id),
  status text NOT NULL CHECK (status IN (
    'DRAFT', 'IN_REVIEW', 'AT_PURCHASING', 'RETURNED_TO_ADMIN', 'RETURNED', 'APPROVED', 'CANCELLED')),
  current_step int,
  amount numeric(18, 2),
  currency text,
  summary text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  version int NOT NULL DEFAULT 1,
  revision int NOT NULL DEFAULT 1,
  returned_comment text,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX documents_site_status_idx ON documents (site_id, status);
CREATE INDEX documents_creator_idx ON documents (creator_id, created_at DESC);
CREATE INDEX documents_type_submitted_idx ON documents (doc_type_id, submitted_at);
CREATE INDEX documents_step_idx ON documents (workflow_id, current_step) WHERE status = 'IN_REVIEW';
CREATE INDEX documents_payload_gin ON documents USING gin (payload);
CREATE INDEX documents_summary_fts ON documents USING gin (to_tsvector('simple', summary));

CREATE TABLE step_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  step_no int NOT NULL,
  revision int NOT NULL,
  assignee_id uuid REFERENCES users(id),
  decision text CHECK (decision IN ('approved', 'returned')),
  comment text,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  received_at timestamptz,
  decided_at timestamptz
);

CREATE INDEX step_instances_doc_idx ON step_instances (document_id, revision, step_no);

CREATE TABLE handover_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  step_no int,
  kind text NOT NULL CHECK (kind IN ('submit', 'receive', 'approve', 'return', 'relay', 'withdraw')),
  handed_over_by uuid NOT NULL REFERENCES users(id),
  handed_over_at timestamptz NOT NULL DEFAULT now(),
  reason text
);

CREATE INDEX handover_doc_idx ON handover_log (document_id, handed_over_at);

CREATE TABLE notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id uuid REFERENCES documents(id) ON DELETE CASCADE,
  event text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);

CREATE TABLE refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id uuid NOT NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);

CREATE TABLE audit_log (
  seq bigserial PRIMARY KEY,
  actor_id uuid REFERENCES users(id),
  entity text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  before jsonb,
  after jsonb,
  at timestamptz NOT NULL DEFAULT now(),
  prev_hash text NOT NULL,
  hash text NOT NULL
);
