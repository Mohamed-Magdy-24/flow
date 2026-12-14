/**
 * Money for an ETA document. ETA allows at most five decimal places on every amount, quantity and
 * rate (sdk.invoicing.eta.gov.eg/documents/invoice-v1-0/), so an amount is held here as an integer
 * number of 1/100000 and never as a float: a total that is off by a hundredth is a rejected invoice.
 */
export const SCALE_DIGITS = 5;
const FACTOR = 100_000n;

/** Reads a decimal written by a person or read from the database, e.g. "1234.5", "0", "12.34567". */
export function parseDecimal(text: string, field = 'amount'): bigint {
  const t = String(text).trim();
  const m = /^(-)?(\d{1,15})(?:\.(\d{1,5}))?$/.exec(t);
  if (!m) throw new Error(`${field} must be a decimal with at most ${SCALE_DIGITS} decimal places`);
  const whole = BigInt(m[2] ?? '0');
  const fraction = (m[3] ?? '').padEnd(SCALE_DIGITS, '0');
  const value = whole * FACTOR + BigInt(fraction.length > 0 ? fraction : '0');
  return m[1] === '-' ? -value : value;
}

/** Writes an amount the way ETA reads it: plain decimal, no exponent, at least two decimal places. */
export function formatDecimal(value: bigint): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / FACTOR;
  const trimmed = (abs % FACTOR).toString().padStart(SCALE_DIGITS, '0').replace(/0+$/, '');
  const fraction = trimmed.length === 0 ? '00' : trimmed.length === 1 ? `${trimmed}0` : trimmed;
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

/** The number a JSON document carries, taken from the exact decimal rather than from arithmetic. */
export function toJsonNumber(value: bigint): number {
  return Number(formatDecimal(value));
}

/** Division that rounds half away from zero, so 0.005 becomes 0.01 in both directions. */
export function divideHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new Error('division by zero');
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  if (remainder === 0n) return quotient;
  const absRemainder = remainder < 0n ? -remainder : remainder;
  const absDenominator = denominator < 0n ? -denominator : denominator;
  if (absRemainder * 2n < absDenominator) return quotient;
  const sameSign = numerator < 0n === denominator < 0n;
  return sameSign ? quotient + 1n : quotient - 1n;
}

export function add(a: bigint, b: bigint): bigint {
  return a + b;
}

export function subtract(a: bigint, b: bigint): bigint {
  return a - b;
}

/** a × b for two amounts. */
export function multiply(a: bigint, b: bigint): bigint {
  return divideHalfUp(a * b, FACTOR);
}

/** A percentage of an amount, where rate is a percentage (14 means 14%) held to five decimal places. */
export function percentOf(amount: bigint, rate: bigint): bigint {
  return divideHalfUp(amount * rate, 100n * FACTOR);
}

export function sum(values: readonly bigint[]): bigint {
  return values.reduce((total, v) => total + v, 0n);
}

export function isNegative(value: bigint): boolean {
  return value < 0n;
}
