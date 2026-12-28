import { z } from 'zod';
import { configEmail, roleCode, siteCode } from './configuration-fields.js';
import { checkFilterRanges, documentFilterShape } from './document-filters.js';

/**
 * One saved filter in the configuration file (#59): a named document-list
 * filter set and who its owner shared it with. The list filters that name
 * a person or a factory by id in the table travel by email and factory
 * code instead (`creatorEmail`, `handlerEmail`, `siteCode`); every other
 * filter keeps the list's own vocabulary, so a travelled filter can never
 * hold a filter the list cannot run. A filter grants no document access —
 * the list's visibility rules still decide what applying it returns — so
 * carrying one widens nobody's access.
 */
const { creatorId: _creatorId, handlerId: _handlerId, siteId: _siteId, ...listFilters } = documentFilterShape;

export const configSavedFilterParams = z
  .object({
    ...listFilters,
    creatorEmail: configEmail.optional(),
    handlerEmail: configEmail.optional(),
    siteCode: siteCode.optional(),
  })
  .strict()
  .superRefine(checkFilterRanges);

export const configSavedFilterShare = z
  .object({
    subjectKind: z.enum(['user', 'role', 'site']),
    email: configEmail.nullable().default(null),
    roleCode: roleCode.nullable().default(null),
    siteCode: siteCode.nullable().default(null),
  })
  .strict()
  .refine(
    (s) =>
      (s.subjectKind === 'user') === (s.email !== null) &&
      (s.subjectKind === 'role') === (s.roleCode !== null) &&
      (s.subjectKind === 'site') === (s.siteCode !== null),
    'one subject',
  );

export const configSavedFilter = z
  .object({
    ownerEmail: configEmail,
    name: z.string().trim().min(1).max(120),
    params: configSavedFilterParams,
    shares: z.array(configSavedFilterShare).max(200).default([]),
  })
  .strict()
  .refine((f) => f.shares.every((s) => s.email !== f.ownerEmail), 'shared with owner');

export type ConfigSavedFilter = z.infer<typeof configSavedFilter>;
export type ConfigSavedFilterParams = z.infer<typeof configSavedFilterParams>;
export type ConfigSavedFilterShare = z.infer<typeof configSavedFilterShare>;

/** The natural key of a saved filter: its owner and its name. */
export const savedFilterKey = (f: ConfigSavedFilter): string => `${f.ownerEmail} ${f.name}`;

/** The natural key of one share of a saved filter. */
export const savedFilterShareKey = (s: ConfigSavedFilterShare): string =>
  `${s.subjectKind}:${s.email ?? s.roleCode ?? s.siteCode ?? ''}`;
