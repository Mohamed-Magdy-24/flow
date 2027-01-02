import { checkFilterRanges, documentFilterShape } from '../../../../domain/document-filters.js';
import { z } from 'zod';
import { numberTextField } from '../../validation.js';

export const idParam = z.object({ id: z.string().uuid() });

export const amount = numberTextField(/^\d{1,16}(\.\d{1,2})?$/, 'number_format');

export const currency = z.string().regex(/^[A-Z]{3}$/);

export const content = {
  summary: z.string().min(3).max(300),
  amount: amount.nullish(),
  currency: currency.nullish(),
  payload: z.record(z.string(), z.unknown()),
};

export const createBody = z.object({ typeCode: z.string().min(1).max(10), siteId: z.string().uuid(), onBehalfOfId: z.string().uuid().optional(), ...content, /** His 17.7: chosen at upload, never edited afterwards. */ custody: z.boolean().optional() }).strict();

export const forwardBody = z.object({ userId: z.string().uuid() }).strict();

export const reassignBody = z.object({ version: z.number().int().positive(), userId: z.string().uuid() }).strict();

export const bulkBody = z.object({ items: z.array(z.object({ id: z.string().uuid(), version: z.number().int().positive() }).strict()).min(1).max(50) }).strict();

export const glassBody = z.object({ reason: z.string().min(10).max(1000) }).strict();

export const updateBody = z.object({ version: z.number().int().positive(), ...content }).strict();

export const versionBody = z.object({ version: z.number().int().positive() }).strict();

export const signatureBody = z.object({ mime: z.enum(['image/png', 'image/jpeg']), data: z.string().min(1).max(1_000_000) }).strict();

export const approveBody = z.object({ version: z.number().int().positive(), signature: signatureBody.optional() }).strict();

export const returnBody = z
  .object({
    version: z.number().int().positive(),
    comment: z.string().max(5000),
    /** Where it goes: the stage's own target by default, or the accounts admin on purpose. */
    to: z.enum(['creator', 'accounts_admin']).optional(),
  })
  .strict();

export const relayBody = z.object({ version: z.number().int().positive(), note: z.string().max(2000).optional() }).strict();

export const payBody = z.object({ version: z.number().int().positive(), reference: z.string().min(2).max(120), note: z.string().max(2000).optional() }).strict();

export const cancelBody = z.object({ version: z.number().int().positive(), reason: z.string().max(5000) }).strict();

export const listQuery = z
  .object({
    ...documentFilterShape,
    scope: z.enum(['mine', 'visible']).optional(),
    page: z.string().max(20).optional(),
    page_size: z.string().max(20).optional(),
    export: z.string().max(2).optional(),
  })
  .strict()
  .superRefine(checkFilterRanges);
