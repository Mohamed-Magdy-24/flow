import type { TFunction } from 'i18next';
import type { EtaSubmission } from '../../shared/api/types';

/**
 * What a person reads in the submission record, and how a date field is rendered.
 *
 * The rule these helpers exist for: a screen never prints a raw code as if it were a sentence. A
 * submission state Flow has a sentence for reads as that sentence; a state it has never seen reads as
 * a plain statement that the answer was not recognised, not as the code. An identifier the Tax
 * Authority itself issued (an error code) is only ever shown inside a monospaced element, next to a
 * sentence that says what it is.
 */

const KNOWN_OUTCOMES = ['accepted', 'rejected', 'failed'] as const;

/** The sentence for a submission state, and a readable fallback for a state nobody has written one for. */
export function submissionOutcomeLabel(t: TFunction, outcome: string | null | undefined): string {
  if (outcome && (KNOWN_OUTCOMES as readonly string[]).includes(outcome)) return t(`eta.outcome.${outcome}`);
  return t('eta.outcomeUnknown');
}

/** What the authority said, as a sentence; a bare code is never returned as prose. */
export function submissionMessage(t: TFunction, row: Pick<EtaSubmission, 'errorMessage' | 'errorCode'>): string {
  if (row.errorMessage && row.errorMessage.trim().length > 0) return row.errorMessage;
  if (row.errorCode) return t('eta.codeOnly');
  return t('eta.messageMissing');
}
