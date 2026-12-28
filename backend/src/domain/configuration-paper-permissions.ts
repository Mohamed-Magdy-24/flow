import { z } from 'zod';
import { siteCode } from './configuration-fields.js';
import { normalizeEmail } from './identity-text.js';
import { PAPER_PERMISSION } from './paper-permissions.js';

/**
 * One paper right in the configuration file (#59): who may create, receive
 * or print a paper at a factory, or send the original on a named route
 * between two factories. Named by email and factory codes only — no ids,
 * and nothing secret exists to carry. The direction is read off the
 * permission, exactly as the access screen derives it: a route right
 * (`papers.send`) names its destination factory, a site right never does,
 * and a paper cannot be sent to the factory it is already at.
 */
export const configPaperPermission = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail),
    permission: z.enum([
      PAPER_PERMISSION.create,
      PAPER_PERMISSION.receive,
      PAPER_PERMISSION.print,
      PAPER_PERMISSION.send,
    ]),
    siteCode,
    /** The factory the paper goes to, on a route right; null on a site right. */
    counterpartSiteCode: siteCode.nullable().default(null),
  })
  .strict()
  .refine(
    (g) => (g.permission === PAPER_PERMISSION.send) === (g.counterpartSiteCode !== null),
    'direction',
  )
  .refine((g) => g.counterpartSiteCode === null || g.counterpartSiteCode !== g.siteCode, 'same factory');

export type ConfigPaperPermission = z.infer<typeof configPaperPermission>;

/** The natural key of a paper right: person, permission and both factory ends. */
export const paperPermissionKey = (g: ConfigPaperPermission): string =>
  `${g.email} ${g.permission} ${g.siteCode}${g.counterpartSiteCode ? `>${g.counterpartSiteCode}` : ''}`;
