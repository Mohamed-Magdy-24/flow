/// The card kinds the cycle board offers, in the order the add menu lists
/// them. One place, so the board and any later reader agree on the set.
// Signing and review are separate cards, the same two the web toolbar offers. 'approval' is not
// offered any more; a board saved before the split still carries it and still opens.
// Call-paper is retired and the paper itself is a card he can drag in; a board saved before this
// still opens, because the backend accepts the old kind, but the menu offers the paper card.
const cycleCardKinds = <String>['trigger', 'sign', 'review', 'paper', 'action'];
