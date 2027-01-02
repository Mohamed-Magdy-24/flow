import { describe, expect, it } from 'vitest';
import { PIN_DIGITS, isPinShape, pinProblem } from '../../src/domain/pin.js';

describe('what a PIN may be', () => {
  it('is six digits and nothing else', () => {
    expect(PIN_DIGITS).toBe(6);
    expect(isPinShape('284617')).toBe(true);
    for (const bad of ['28461', '2846170', '28461a', '', ' 284617', '284617 ']) {
      expect(isPinShape(bad), bad).toBe(false);
    }
  });

  it('refuses the guesses a stranger makes first, and says what to do instead', () => {
    expect(pinProblem('284617')).toBeNull();
    for (const guessable of ['111111', '000000', '123456', '654321', '121212', '1234']) {
      const problem = pinProblem(guessable);
      expect(problem, guessable).toBeTruthy();
      // The message names the fix, not only the refusal.
      expect(problem!.length).toBeGreaterThan(20);
    }
  });

  it('accepts a PIN that merely starts with a pair', () => {
    expect(pinProblem('112233')).toBeNull();
    expect(pinProblem('284612')).toBeNull();
  });
});
