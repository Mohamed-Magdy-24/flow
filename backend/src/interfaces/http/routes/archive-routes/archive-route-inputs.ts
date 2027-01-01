import { z } from 'zod';

export const idParam = z.object({ id: z.string().uuid() });

export const BYTES_PER_MB = 1024 * 1024;

export const MULTIPART_ALLOWANCE_BYTES = BYTES_PER_MB;

export const createBody = z.object({
  siteId: z.string().uuid(),
  typeCode: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(200),
  referenceNo: z.string().trim().max(80).nullish(),
  docDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(2000).nullish(),
});

export const policyBody = z.object({ autoArchiveDays: z.number().int().min(0).max(3650) });

export const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const searchQuery = z
  .object({
    q: z.string().trim().max(100).optional(),
    type: z.string().trim().max(40).optional(),
    site_id: z.string().uuid().optional(),
    year: z.coerce.number().int().min(1900).max(2100).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    day: z.coerce.number().int().min(1).max(31).optional(),
    /** Document-date range and filed-on range, each inclusive. */
    date_from: calendarDay.optional(),
    date_to: calendarDay.optional(),
    created_from: calendarDay.optional(),
    created_to: calendarDay.optional(),
    creator_id: z.string().uuid().optional(),
    mine: z.enum(['0', '1']).optional(),
    /** Whose records: mine, or my department's. Empty means everything the account may see. */
    whose: z.enum(['mine', 'department']).optional(),
    has_files: z.enum(['0', '1']).optional(),
    sort: z.enum(['docDate', 'created', 'title']).optional(),
  })
  .refine((v) => !v.date_from || !v.date_to || v.date_from <= v.date_to, { message: 'The first date is after the last date' })
  .refine((v) => !v.created_from || !v.created_to || v.created_from <= v.created_to, { message: 'The first date is after the last date' });
