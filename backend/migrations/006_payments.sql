-- Treasury disbursement records: an approved monetary voucher marked as paid.
CREATE TABLE IF NOT EXISTS document_payments (
  document_id uuid PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
  reference text NOT NULL,
  note text,
  paid_by uuid NOT NULL REFERENCES users(id),
  paid_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE handover_log DROP CONSTRAINT IF EXISTS handover_log_kind_check;
ALTER TABLE handover_log ADD CONSTRAINT handover_log_kind_check CHECK (kind IN ('submit', 'receive', 'approve', 'return', 'relay', 'withdraw', 'purchase', 'pay'));
