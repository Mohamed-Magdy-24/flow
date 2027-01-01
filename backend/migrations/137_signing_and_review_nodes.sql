-- 137: a stage says whether it is a signing stage or a review stage.
--
-- Until now a board had one kind of approval card, and whether the holder had to put a signature on
-- the paper was a checkbox inside the card's config. The report asks for the two to be separate
-- cards, because "sign here" and "look at this" are different asks and the board should say which it
-- is. The engine keeps one step kind for both: the difference is requires_signature on the derived
-- step, so nothing about how a paper moves changes.
--
-- 'approval' stays accepted. Every board saved before this migration carries it, and a card that
-- only moved must not stop loading; the editor stops offering it for new cards instead.

ALTER TABLE cycle_nodes DROP CONSTRAINT cycle_nodes_kind_check;
ALTER TABLE cycle_nodes
  ADD CONSTRAINT cycle_nodes_kind_check
  CHECK (kind IN ('trigger', 'approval', 'action', 'subflow', 'sign', 'review'));
