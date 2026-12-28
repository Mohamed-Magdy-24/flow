import { z } from 'zod';
import { configEmail, siteCode, typeCode } from './configuration-fields.js';

/**
 * One recurring paper in the configuration file (#59): whose draft is
 * raised again, of which type, at which factory, on which cadence.
 * Named by email, type code and factory code only. The payload is the
 * paper's own field values (text, numbers, dates, choices — the form
 * schema has no person or factory picker to hide an id in); a payload
 * value shaped like an id keeps the whole recurring paper behind at
 * export, because ids mean nothing in the installation reading the file.
 * An imported recurring paper lands paused, like an automation: turning
 * it on is a person's decision in the installation that will raise it.
 */
const scalar = z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]);

export const configRecurringPaper = z
  .object({
    ownerEmail: configEmail,
    typeCode,
    siteCode,
    summary: z.string().trim().min(1).max(300),
    amount: z.string().regex(/^\d{1,16}(\.\d{1,2})?$/).nullable().default(null),
    currency: z.string().trim().length(3).toUpperCase().nullable().default(null),
    payload: z.record(z.string().max(80), scalar).default({}),
    cadence: z.enum(['weekly', 'monthly', 'quarterly', 'yearly']),
    active: z.boolean(),
    nextRunAt: z.string().datetime().transform((v) => new Date(v).toISOString()),
  })
  .strict()
  .refine((r) => Object.keys(r.payload).length <= 100, 'payload fields');

export type ConfigRecurringPaper = z.infer<typeof configRecurringPaper>;

/** The natural key of a recurring paper: owner, type, factory, summary and cadence. */
export const recurringKey = (r: ConfigRecurringPaper): string =>
  `${r.ownerEmail} ${r.typeCode}@${r.siteCode} ${r.cadence} ${r.summary}`;
