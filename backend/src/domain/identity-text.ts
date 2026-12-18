/**
 * How an account's email and name are written down. Both are stored in Unicode NFC, so the same
 * address or name typed with decomposed accents (e + combining acute) and with precomposed ones
 * (é) is one account and one spelling, not two that merely look alike: without this, a second
 * account could be registered under a visually identical email that the unique index sees as
 * different, and a name could be stored in a form search and reports do not match.
 */

/** The stored form of an email: NFC, trimmed, lower case (lower-casing can decompose, so NFC again). */
export function normalizeEmail(email: string): string {
  return email.normalize('NFC').trim().toLowerCase().normalize('NFC');
}

/** The stored form of a person's name: NFC and trimmed. Case is the person's own. */
export function normalizeFullName(fullName: string): string {
  return fullName.normalize('NFC').trim();
}
