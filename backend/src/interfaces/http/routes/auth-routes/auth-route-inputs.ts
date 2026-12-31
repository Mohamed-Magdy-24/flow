import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors.js';
import type { TokenPair } from '../../../../application/auth-service.js';
import { companyEmailField, nameField, signInEmailField } from '../../validation.js';

export const decoyPair = (accessTtlSeconds: number): TokenPair => {
  const part = (bytes: number) => randomBytes(bytes).toString('base64url');
  return { accessToken: `${part(24)}.${part(72)}.${part(32)}`, refreshToken: part(32), expiresIn: accessTtlSeconds };
};

export const loginBody = z.object({ email: signInEmailField(), password: z.string().min(1).max(256), rememberMe: z.boolean().optional() });

/**
 * Sign-up creates the administrator and nothing else, so the form carries nothing else: no role, no
 * department, no position and no location. The setup code is what makes the account possible.
 */
export const registerBody = z
  .object({
    fullName: nameField(120, 2),
    email: companyEmailField(),
    password: z.string().min(8).max(128),
    locale: z.enum(['en', 'ar']).optional(),
    activationCode: z.string().trim().min(1).max(40),
    /** Sign-up is session-only unless the client asks for "remember me" explicitly. */
    rememberMe: z.boolean().optional(),
  })
  .strict();

export const requireJson = (headers: {[key: string]: unknown}): void => {
  const type = typeof headers['content-type'] === 'string' ? headers['content-type'] : '';
  if (!/^application\/json(?:\s*;|$)/iu.test(type.trim())) throw new AppError('bad_request', 'Send the request as JSON');
};
