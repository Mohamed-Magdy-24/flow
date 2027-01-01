import '.././CyclesPage.css';

// Signing and review are separate cards: the board says whether the holder signs or only looks.
// 'approval' is not offered any more; a board saved before the split still carries it and still works.
// Call-paper is retired: he asked for "no call-paper", with the paper itself becoming a card. The
// backend still accepts the kind so a board saved before this keeps opening and saving; the palette
// no longer offers it.
export const KINDS = ['trigger', 'sign', 'review', 'action'];

/** The cards a paper stops at: the two that replaced the approval card, and a board saved before. */
export const STAGE_KINDS = ['approval', 'sign', 'review'];
