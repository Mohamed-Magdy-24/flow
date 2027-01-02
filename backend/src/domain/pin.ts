/**
 * The PIN is the second step of signing in: six digits the person chooses in their own account and
 * types after the password. It is never stored or logged in the clear, only as a hash in the same
 * credential path the password uses, and the guess space is small by nature, so the rules below
 * keep the obvious guesses out and the lock in the service is what stops a patient attacker.
 */

export const PIN_DIGITS = 6;
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_LOCK_MINUTES = 15;

/** Six digits: what a person can type on a phone keypad without a keyboard. */
export function isPinShape(pin: string): boolean {
  return new RegExp(`^[0-9]{${PIN_DIGITS}}$`).test(pin);
}

function isStraightRun(digits: string): boolean {
  let ascending = true;
  let descending = true;
  for (let i = 1; i < digits.length; i += 1) {
    const step = digits.charCodeAt(i) - digits.charCodeAt(i - 1);
    if (step !== 1) ascending = false;
    if (step !== -1) descending = false;
  }
  return ascending || descending;
}

function isRepeatedPairPattern(digits: string): boolean {
  const pairs = digits.match(/.{2}/g) ?? [];
  return pairs.length > 1 && pairs.every((pair) => pair === pairs[0]);
}

/**
 * Why this PIN cannot be used, or null when it can. The message is written for the person reading
 * the screen: it says what is wrong and what to do instead, not just that the value was rejected.
 */
export function pinProblem(pin: string): string | null {
  if (!isPinShape(pin)) return `Use exactly ${PIN_DIGITS} digits, nothing else.`;
  if (new Set(pin).size === 1) return 'Every digit is the same. Choose six digits you can remember.';
  if (isStraightRun(pin)) return 'That runs straight up or down the keypad. Choose six digits in no order.';
  if (isRepeatedPairPattern(pin)) return 'That is the same two digits three times. Choose six digits in no order.';
  return null;
}
