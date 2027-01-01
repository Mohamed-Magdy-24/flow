import '.././CyclesPage.css';

// Signing and review are separate cards: the board says whether the holder signs or only looks.
// 'approval' is not offered any more; a board saved before the split still carries it and still works.
export const KINDS = ['trigger', 'sign', 'review', 'subflow', 'action'];

/** The cards a paper stops at: the two that replaced the approval card, and a board saved before. */
export const STAGE_KINDS = ['approval', 'sign', 'review'];
