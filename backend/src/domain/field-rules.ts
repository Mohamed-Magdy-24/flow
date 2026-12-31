import { z } from 'zod';
import { emailDomainProblem, emailShapeProblem, NAME_MAX_LENGTH, nameProblems, numberTextProblems } from './text-rules.js';

/**
 * The rules above, attached to the request schemas.
 *
 * They live in the domain, beside the rules they apply, so a route, a service and a configuration
 * import all refuse the same input with the same code. A refusal names its reason (name_digits,
 * email_domain, number_letters) and the screen translates that code; no sentence is built here.
 */

/** A name field: no digits, no control characters, and never empty. */
export const nameField = (max = NAME_MAX_LENGTH, min = 1) =>
  z.string().trim().min(min).max(max).superRefine((value, ctx) => {
    for (const problem of nameProblems(value)) ctx.addIssue({ code: 'custom', message: problem });
  });

/** An address on the company domain, for every account that is created from now on. */
export const companyEmailField = () =>
  z.string().trim().max(254).superRefine((value, ctx) => {
    // The shape is judged before the domain: "mona" is not an address, and saying so is kinder than
    // telling someone their own name is on the wrong domain.
    const shape = emailShapeProblem(value);
    if (shape) return ctx.addIssue({ code: 'custom', message: shape });
    const problem = emailDomainProblem(value);
    if (problem) ctx.addIssue({ code: 'custom', message: problem });
  });

/** The address a sign-in is typed with: any address shape, because old accounts keep theirs. */
export const signInEmailField = () =>
  z.string().trim().max(254).superRefine((value, ctx) => {
    const shape = emailShapeProblem(value);
    if (shape) ctx.addIssue({ code: 'custom', message: shape });
  });

/**
 * A figure written as text. A letter is named as such (number_letters) before the field's own shape
 * is judged, so "12a" is told what is wrong instead of "invalid".
 */
export const numberTextField = (pattern: RegExp, shape: string) =>
  z.string().trim().superRefine((value, ctx) => {
    const problems = numberTextProblems(value);
    for (const problem of problems) ctx.addIssue({ code: 'custom', message: problem });
    if (problems.length === 0 && !pattern.test(value)) ctx.addIssue({ code: 'custom', message: shape });
  });
