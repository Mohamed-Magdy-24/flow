/// The card kinds the cycle board offers, in the order the add menu lists
/// them. One place, so the board and any later reader agree on the set.
// Signing and review are separate cards, the same two the web toolbar offers. 'approval' is not
// offered any more; a board saved before the split still carries it and still opens.
// Call-paper is retired (the paper itself becomes a card); a board saved before this still opens,
// because the backend accepts the kind, but the menu no longer offers it.
const cycleCardKinds = <String>['trigger', 'sign', 'review', 'action'];
