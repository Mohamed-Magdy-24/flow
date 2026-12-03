-- CFO/GM cancel of in-review documents: handover kind 'cancel'.
ALTER TABLE handover_log DROP CONSTRAINT IF EXISTS handover_log_kind_check;
ALTER TABLE handover_log ADD CONSTRAINT handover_log_kind_check CHECK (kind IN ('submit', 'receive', 'approve', 'return', 'relay', 'withdraw', 'purchase', 'pay', 'cancel'));
