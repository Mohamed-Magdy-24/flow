import { conflict, invalid } from '../shared/errors.js';

/**
 * A document's paper original moving from one factory to another. It leaves as an open movement and
 * closes when the other factory confirms receipt, so "delivered" and "still on its way" are the same
 * fact stated once. At most one movement is open per document.
 */
export interface OpenMovement {
  readonly id: string;
  readonly toSiteId: string;
}

/**
 * The open movement is asked first: the tracked location already follows a send, so a paper on its
 * way to a factory would otherwise read as already sitting there.
 */
export function assertCanSend(open: OpenMovement | null, fromSiteId: string, toSiteId: string): void {
  if (open) throw conflict('The paper is already on its way');
  if (fromSiteId === toSiteId) throw invalid('The paper is already at that factory', { toSiteId: 'same' });
}

export function assertCanReceive(open: OpenMovement | null, movementId: string): void {
  if (!open) throw conflict('No paper is on its way to this document');
  if (open.id !== movementId) throw conflict('That movement is already closed');
}

/** The note the sender leaves with the paper: optional, trimmed, bounded. */
export function cleanMovementNote(note: string | undefined | null): string | null {
  const trimmed = (note ?? '').trim();
  return trimmed.length === 0 ? null : trimmed;
}
