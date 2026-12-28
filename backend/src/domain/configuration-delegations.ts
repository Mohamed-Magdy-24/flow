import { z } from 'zod';
import { configEmail, typeCode } from './configuration-fields.js';

/**
 * One delegation in the configuration file (#59): who may act with whose
 * authority, between two instants, for every paper type or only the named
 * ones. Named by email and type codes only — no ids, and nothing secret
 * exists to carry. Only delegations that have not ended travel: an ended
 * one is history, and reading it into another installation would grant
 * nothing while pretending to.
 */
export const configDelegation = z
  .object({
    delegatorEmail: configEmail,
    delegateEmail: configEmail,
    startsAt: z.string().datetime().transform((v) => new Date(v).toISOString()),
    endsAt: z.string().datetime().transform((v) => new Date(v).toISOString()),
    /** Null means every type, as a null `doc_type_ids` does in the table. */
    typeCodes: z.array(typeCode).min(1).max(200).nullable().default(null),
  })
  .strict()
  .refine((d) => d.delegatorEmail !== d.delegateEmail, 'same person')
  .refine((d) => Date.parse(d.endsAt) > Date.parse(d.startsAt), 'end after start')
  .refine((d) => d.typeCodes === null || new Set(d.typeCodes).size === d.typeCodes.length, 'type twice');

export type ConfigDelegation = z.infer<typeof configDelegation>;

/** The natural key of a delegation: both people, the window and the types. */
export const delegationKey = (d: ConfigDelegation): string =>
  `${d.delegatorEmail}>${d.delegateEmail} ${d.startsAt}..${d.endsAt}` +
  `${d.typeCodes ? ` [${[...d.typeCodes].sort().join(',')}]` : ''}`;
