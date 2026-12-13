-- A stage is open on a paper once. Two open instances for the same stage and revision made a decision
-- ambiguous: the update that records it matched both rows, and a stage could look waiting after it
-- had been decided. The partial index keeps one open instance per stage and revision, so a decision
-- lands on exactly the row it belongs to and a second open of the same stage is refused, not ignored.
--
-- Rows that are already duplicated carry no decision (a decided row is not open), so the extra open
-- copies are removed before the index is built; the oldest stays, which is the one the stage opened
-- with.
DELETE FROM step_instances a
 USING step_instances b
 WHERE a.document_id = b.document_id
   AND a.step_no = b.step_no
   AND a.revision = b.revision
   AND a.decided_at IS NULL
   AND b.decided_at IS NULL
   AND a.assigned_at > b.assigned_at;

CREATE UNIQUE INDEX IF NOT EXISTS step_instances_one_open_idx
  ON step_instances (document_id, step_no, revision)
  WHERE decided_at IS NULL;
