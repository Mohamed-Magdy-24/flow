-- 139: a call-paper card becomes a paper card.
--
-- His words: there is no call-paper, and the paper itself is a card. A paper card names the paper it
-- raises and marks where that paper is raised; it is not a stage, so nothing waits on it and the
-- engine derives no step from it.
--
-- Two things come before the conversion itself.
-- 1. A paper that is waiting at a call-paper stage right now is a live row in document_links
--    (kind = 'subflow', resolved_at IS NULL). Converting under it would leave it waiting for a stage
--    that no longer exists, so the migration counts them, prints the count either way, and refuses
--    while any are left. The count belongs in the deploy log: it is the only place the real number
--    can be read.
-- 2. A call-paper card carries two sides. Both are kept exactly as drawn - nothing moves under a
--    paper - and the card's config records that only the true side is used, so the board can say so
--    instead of leaving a dead line looking live.

DO $$
DECLARE waiting int;
BEGIN
  SELECT count(*) INTO waiting FROM document_links WHERE kind = 'subflow' AND resolved_at IS NULL;
  RAISE NOTICE 'call-paper conversion: % paper(s) waiting at a call-paper stage', waiting;
  IF waiting > 0 THEN
    RAISE EXCEPTION 'A paper is waiting at a call-paper stage (% row(s) in document_links). Resolve or return those papers, then run this again.', waiting;
  END IF;
END $$;

ALTER TABLE cycle_nodes DROP CONSTRAINT cycle_nodes_kind_check;
ALTER TABLE cycle_nodes
  ADD CONSTRAINT cycle_nodes_kind_check
  CHECK (kind IN ('trigger', 'approval', 'action', 'subflow', 'sign', 'review', 'paper'));

UPDATE cycle_nodes
   SET kind = 'paper',
       config = config
         || jsonb_build_object('documentTypeCode', config->>'subflowTypeCode')
         || jsonb_build_object('unusedSide', 'false')
 WHERE kind = 'subflow';
