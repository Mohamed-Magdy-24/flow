-- 140: how many boards keep their stage lists per stage rather than under one paper card.
--
-- Nothing changes here. The paper card owns the four stage lists only when the board's stages carry
-- none of their own or carry exactly the paper's; every other board keeps them per stage, and its
-- card says so in plain words. That is a decision about access, so the operator gets the real number
-- from the deploy log instead of a figure guessed from a test database that starts empty.
DO $$
DECLARE
  mixed int;
  split int;
BEGIN
  -- A schema built without the stage-permission columns (a harness that stops before 123, or an
  -- installation mid-upgrade) has nothing to count here; the migration says so instead of failing.
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'workflow_steps' AND column_name = 'view_role_codes'
  ) THEN
    RAISE NOTICE 'paper roles: this schema carries no stage permission lists, so there is nothing to count';
    RETURN;
  END IF;
  SELECT count(*) INTO mixed FROM (
    SELECT w.id
    FROM workflows w
    JOIN workflow_steps s ON s.workflow_id = w.id
    WHERE (s.view_role_codes <> '{}' OR s.edit_role_codes <> '{}' OR s.view_user_ids <> '{}' OR s.edit_user_ids <> '{}')
    GROUP BY w.id
    HAVING count(DISTINCT (s.view_role_codes, s.edit_role_codes, s.view_user_ids, s.edit_user_ids)) > 1
  ) boards;
  -- A board where some stages carry lists and others carry none is not mixed, but a paper card does
  -- not cover it either: the empty stages would gain whatever list it carried.
  SELECT count(*) INTO split FROM (
    SELECT w.id
    FROM workflows w
    JOIN workflow_steps s ON s.workflow_id = w.id
    GROUP BY w.id
    HAVING count(*) FILTER (WHERE s.view_role_codes <> '{}' OR s.edit_role_codes <> '{}' OR s.view_user_ids <> '{}' OR s.edit_user_ids <> '{}') > 0
       AND count(*) FILTER (WHERE NOT (s.view_role_codes <> '{}' OR s.edit_role_codes <> '{}' OR s.view_user_ids <> '{}' OR s.edit_user_ids <> '{}')) > 0
  ) boards;
  RAISE NOTICE 'paper roles: % boards carry differing stage lists (per-stage kept); % boards mix listed and unlisted stages', mixed, split;
END $$;
