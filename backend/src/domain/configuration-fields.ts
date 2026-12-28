import { z } from 'zod';
import { normalizeEmail } from './identity-text.js';

/**
 * Field schemas shared by the sections of the configuration file
 * (configuration-file.ts and its named section modules), so a code or a
 * label means the same shape wherever it appears in the file.
 */
/** A catalogue code's shape; the import checks the code exists in this installation's catalogue. */
export const roleCode = z.string().regex(/^[a-z][a-z0-9_]{1,59}$/, 'unknown role');
export const siteCode = z.string().regex(/^[A-Z0-9]{1,8}$/);
export const typeCode = z.string().regex(/^[A-Z]{2,6}$/);
export const departmentName = z.string().trim().min(1).max(80);
export const label = z.string().trim().min(1).max(80);
/** A person, named the only way that means anything across installations. */
export const configEmail = z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail);
