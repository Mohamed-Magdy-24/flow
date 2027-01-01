import '.././CyclesPage.css';

// Signing and review are separate cards: the board says whether the holder signs or only looks.
// 'approval' is not offered any more; a board saved before the split still carries it and still works.
// Call-paper is retired: he asked for "no call-paper", with the paper itself becoming a card he can
// drag in and link. The backend still accepts the old kind so a board saved before this keeps
// opening and saving, but the palette offers the paper card instead.
export const KINDS = ['trigger', 'sign', 'review', 'paper', 'action'];

/** The cards a paper stops at: the two that replaced the approval card, and a board saved before. */
export const STAGE_KINDS = ['approval', 'sign', 'review'];
