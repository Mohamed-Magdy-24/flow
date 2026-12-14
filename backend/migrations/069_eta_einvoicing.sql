-- 069: Egyptian Tax Authority (ETA) e-invoicing.
--
-- Three things live here: the configuration an administrator enters for one factory (the issuer
-- identity and the tax codes it may use), the invoice data that comes off a paper (receiver and
-- line items), and the record of the document Flow built and of every attempt to sign and submit it.
--
-- The feature also adds three capabilities (documents.etaInvoice, documents.etaSubmit, admin.eta).
-- A capability is three parts and this file is the third: the catalog entry in
-- src/domain/capabilities.ts, the verb in src/domain/rules/actions.ts, and the rules below, written
-- in the same migration as the tables. A capability with no rule is denied to everyone, including
-- the roles that hold it, because the engine reads access_rules and nothing else.
--
-- No secret is stored in the clear. The ERP client secret is sealed with INTEGRATION_SECRET_KEY
-- exactly like an integration endpoint secret, and it is never returned by any route.
--
-- A fresh installation starts with none of this: no issuer profile, no tax codes. Generating an
-- invoice before an administrator enters them is refused, so Flow never invents a tax rate.

CREATE TABLE IF NOT EXISTS eta_issuer_profiles (
  site_id                 uuid PRIMARY KEY REFERENCES sites(id) ON DELETE CASCADE,
  taxpayer_rin            text NOT NULL CHECK (taxpayer_rin ~ '^[0-9]{9}$'),
  taxpayer_name           text NOT NULL CHECK (length(taxpayer_name) BETWEEN 1 AND 200),
  taxpayer_activity_code  text NOT NULL CHECK (taxpayer_activity_code ~ '^[0-9]{4}$'),
  branch_id               text NOT NULL CHECK (length(branch_id) BETWEEN 1 AND 10),
  -- What Flow puts in front of the paper's number in the reference ETA keeps (internalID). Empty
  -- means the paper's own number, which is what a company with no convention of its own wants.
  serial_prefix           text CHECK (serial_prefix IS NULL OR length(serial_prefix) BETWEEN 1 AND 10),
  country                 text NOT NULL DEFAULT 'EG' CHECK (country = 'EG'),
  governate               text NOT NULL CHECK (length(governate) BETWEEN 1 AND 100),
  region_city             text NOT NULL CHECK (length(region_city) BETWEEN 1 AND 100),
  street                  text NOT NULL CHECK (length(street) BETWEEN 1 AND 200),
  building_number         text NOT NULL CHECK (length(building_number) BETWEEN 1 AND 50),
  postal_code             text CHECK (postal_code IS NULL OR length(postal_code) <= 20),
  floor                   text CHECK (floor IS NULL OR length(floor) <= 20),
  room                    text CHECK (room IS NULL OR length(room) <= 20),
  landmark                text CHECK (landmark IS NULL OR length(landmark) <= 200),
  additional_information  text CHECK (additional_information IS NULL OR length(additional_information) <= 200),
  -- The ERP system's client id is an identifier, not a secret; the secret next to it is sealed.
  client_id               text CHECK (client_id IS NULL OR length(client_id) <= 200),
  client_secret_sealed    text,
  environment             text NOT NULL DEFAULT 'preproduction' CHECK (environment IN ('preproduction', 'production')),
  -- Where a reader is sent when scanning the QR on a printed invoice: a URL with {uuid} and {longId}.
  verification_url_template text CHECK (verification_url_template IS NULL OR length(verification_url_template) <= 500),
  updated_by              uuid NOT NULL REFERENCES users(id),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CHECK ((client_id IS NULL) = (client_secret_sealed IS NULL))
);

-- The tax codes one factory may put on a line, with the rate that factory actually charges.
-- The code and subtype values come from ETA's published tax type table; the rate is the
-- company's own number, entered by an administrator, never a default.
CREATE TABLE IF NOT EXISTS eta_tax_codes (
  site_id    uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  code       text NOT NULL CHECK (code ~ '^T([1-9]|1[0-9]|20)$'),
  subtype    text NOT NULL DEFAULT '' CHECK (length(subtype) <= 10),
  name_en    text NOT NULL CHECK (length(name_en) BETWEEN 1 AND 120),
  name_ar    text NOT NULL CHECK (length(name_ar) BETWEEN 1 AND 120),
  rate       numeric(9, 5) NOT NULL DEFAULT 0 CHECK (rate >= 0 AND rate <= 999),
  active     boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (site_id, code, subtype)
);

-- Who the paper invoices: the receiver identity and address ETA requires, entered with the paper.
CREATE TABLE IF NOT EXISTS document_invoice_parties (
  document_id            uuid PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
  receiver_type          text NOT NULL CHECK (receiver_type IN ('B', 'P', 'F')),
  receiver_id            text NOT NULL CHECK (length(receiver_id) BETWEEN 1 AND 30),
  receiver_name          text NOT NULL CHECK (length(receiver_name) BETWEEN 1 AND 200),
  country                text NOT NULL DEFAULT 'EG' CHECK (length(country) = 2),
  governate              text NOT NULL CHECK (length(governate) BETWEEN 1 AND 100),
  region_city            text NOT NULL CHECK (length(region_city) BETWEEN 1 AND 100),
  street                 text NOT NULL CHECK (length(street) BETWEEN 1 AND 200),
  building_number        text NOT NULL CHECK (length(building_number) BETWEEN 1 AND 50),
  postal_code            text CHECK (postal_code IS NULL OR length(postal_code) <= 20),
  floor                  text CHECK (floor IS NULL OR length(floor) <= 20),
  room                   text CHECK (room IS NULL OR length(room) <= 20),
  landmark               text CHECK (landmark IS NULL OR length(landmark) <= 200),
  additional_information text CHECK (additional_information IS NULL OR length(additional_information) <= 200),
  payment_terms          text CHECK (payment_terms IS NULL OR length(payment_terms) <= 500),
  invoice_date           date NOT NULL,
  updated_by             uuid NOT NULL REFERENCES users(id),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

-- One line of the invoice, as it was entered from the paper. Amounts are computed when the
-- document is generated and stored in eta_documents.payload, which is the record that was signed.
CREATE TABLE IF NOT EXISTS document_invoice_lines (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id    uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  line_no        int NOT NULL CHECK (line_no > 0),
  description    text NOT NULL CHECK (length(description) BETWEEN 1 AND 500),
  item_type      text NOT NULL CHECK (item_type IN ('EGS', 'GS1')),
  item_code      text NOT NULL CHECK (length(item_code) BETWEEN 1 AND 100),
  unit_type      text NOT NULL CHECK (length(unit_type) BETWEEN 1 AND 10),
  quantity       numeric(18, 5) NOT NULL CHECK (quantity > 0),
  unit_price     numeric(18, 5) NOT NULL CHECK (unit_price >= 0),
  discount_rate  numeric(9, 5) CHECK (discount_rate IS NULL OR (discount_rate >= 0 AND discount_rate <= 100)),
  discount_amount numeric(18, 5) CHECK (discount_amount IS NULL OR discount_amount >= 0),
  tax_code       text NOT NULL,
  tax_subtype    text NOT NULL DEFAULT '',
  tax_rate       numeric(9, 5) NOT NULL CHECK (tax_rate >= 0 AND tax_rate <= 999),
  fixed_tax_amount numeric(18, 5) CHECK (fixed_tax_amount IS NULL OR fixed_tax_amount >= 0),
  internal_code  text CHECK (internal_code IS NULL OR length(internal_code) <= 100),
  UNIQUE (document_id, line_no)
);
CREATE INDEX IF NOT EXISTS document_invoice_lines_doc_idx ON document_invoice_lines (document_id, line_no);

-- The document Flow built for the paper: the exact payload, the hash that was signed, and what
-- ETA answered. payload is never edited after signing; a change means a new document.
CREATE TABLE IF NOT EXISTS eta_documents (
  document_id          uuid PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
  internal_uuid        uuid NOT NULL UNIQUE,
  environment          text NOT NULL CHECK (environment IN ('preproduction', 'production')),
  status               text NOT NULL CHECK (status IN ('generated', 'signed', 'submitted', 'accepted', 'rejected', 'invalid', 'failed')),
  -- The document exactly as it was built and signed: text, not jsonb, because the signature covers
  -- these bytes and jsonb keeps neither their order nor their number formatting.
  payload              text NOT NULL CHECK (length(payload) > 0),
  canonical_hash       text CHECK (canonical_hash IS NULL OR canonical_hash ~ '^[0-9a-f]{64}$'),
  signature            jsonb,
  eta_uuid             text,
  eta_long_id          text,
  eta_submission_uuid  text,
  generated_at         timestamptz NOT NULL DEFAULT now(),
  signed_at            timestamptz,
  submitted_at         timestamptz,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CHECK (status = 'generated' OR canonical_hash IS NOT NULL),
  CHECK (status NOT IN ('signed', 'submitted', 'accepted', 'rejected') OR signature IS NOT NULL)
);

-- Every call to ETA, kept so a failure is visible and never silently retried into a duplicate.
CREATE TABLE IF NOT EXISTS eta_submissions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id      uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  attempt          int NOT NULL CHECK (attempt > 0),
  environment      text NOT NULL CHECK (environment IN ('preproduction', 'production')),
  http_status      int,
  outcome          text NOT NULL CHECK (outcome IN ('accepted', 'rejected', 'failed')),
  submission_uuid  text,
  eta_uuid         text,
  long_id          text,
  error_code       text,
  error_message    text,
  correlation_id   text,
  requested_at     timestamptz NOT NULL DEFAULT now(),
  responded_at     timestamptz,
  UNIQUE (document_id, attempt)
);
CREATE INDEX IF NOT EXISTS eta_submissions_doc_idx ON eta_submissions (document_id, attempt DESC);

-- The three capabilities this feature adds, as rules, in the same migration as the tables they
-- guard. The codes follow the shape 068 uses: one rule per position role that holds the capability,
-- and one rule on everyone for the capability every signed-in account holds.
INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':role:' || v.role_code, 'role', v.role_code, v.action, 'global', 'allow', 'generated',
       'Held by the position role by default'
FROM (VALUES
  ('documents.etaSubmit', 'cfo'),
  ('documents.etaSubmit', 'gm'),
  ('documents.etaSubmit', 'administrator'),
  ('documents.etaSubmit', 'finance_manager'),
  ('documents.etaSubmit', 'accounts_manager'),
  ('admin.eta', 'cfo'),
  ('admin.eta', 'gm'),
  ('admin.eta', 'administrator')
) AS v(action, role_code)
ON CONFLICT (code) DO NOTHING;

INSERT INTO access_rules (code, subject_kind, action, resource_kind, effect, origin, note)
SELECT 'cap:' || v.action || ':everyone', 'everyone', v.action, 'global', 'allow', 'generated',
       'Held by every signed-in account'
FROM (VALUES
  ('documents.etaInvoice')
) AS v(action)
ON CONFLICT (code) DO NOTHING;
