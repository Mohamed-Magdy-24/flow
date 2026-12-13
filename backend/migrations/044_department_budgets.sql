-- Department budgets: what one department may spend on one document type in one fiscal year.
-- Kept per department and type rather than per department alone, because the owner asked to see
-- allocated, spent, consumed and remaining for each type a department uses.
CREATE TABLE department_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  doc_type_id uuid NOT NULL REFERENCES document_types(id) ON DELETE CASCADE,
  fiscal_year int NOT NULL CHECK (fiscal_year BETWEEN 2000 AND 2100),
  allocated numeric(18, 2) NOT NULL CHECK (allocated >= 0),
  currency text NOT NULL,
  updated_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (department_id, doc_type_id, fiscal_year)
);

CREATE INDEX department_budgets_year_idx ON department_budgets (fiscal_year, department_id);
