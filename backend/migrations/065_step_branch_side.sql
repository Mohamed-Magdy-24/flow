-- 065: which side of a decision the paper took.
--
-- A stage with a true/false branch sends the paper down the side the condition chose. The choice is
-- made on every approval and was thrown away, so the paper's own timeline could not say which way it
-- went. The side is written on the step that decided it, where it belongs: one decision, one row.
ALTER TABLE step_instances ADD COLUMN branch_side text;

ALTER TABLE step_instances ADD CONSTRAINT step_instances_branch_side_check
  CHECK (branch_side IS NULL OR branch_side IN ('true', 'false'));
