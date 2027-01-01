-- 138: an approval card becomes a signing card or a review card.
--
-- His words: "every approval needs a signature" is a useless option, because the canvas determines
-- whether the person signs or only reviews. The board now has a signing card and a review card, so
-- the checkbox inside the old approval card is retired - and with it the ambiguity of a card that
-- says neither. Every existing approval card is resolved by the choice it already carried:
-- a card that required a signature becomes a signing card, and every other one becomes a review
-- card, which is what it did in practice.
--
-- Drafts saved before this keep kind 'approval' in their stored canvas; the engine still accepts it,
-- so an old draft publishes, and the next save of that board writes the two new kinds.

UPDATE cycle_nodes
   SET kind = 'sign'
 WHERE kind = 'approval'
   AND config->>'requiresSignature' = 'true';

UPDATE cycle_nodes
   SET kind = 'review'
 WHERE kind = 'approval';
