import { z } from 'zod';
import { label, roleCode } from './configuration-fields.js';

/**
 * One role definition in the configuration file (#59): the catalogue row an
 * administrator made — names, flags, claim scope and its default capability
 * bundle — so a copied installation keeps custom roles instead of skipping
 * every grant and cycle stage that names them. `is_system` never travels:
 * which roles are system roles is this installation's own trust marker, and
 * a file must not mint one. Capability keys are plain strings here; the
 * import drops keys this installation does not enforce, with a warning.
 */
export const configRole = z
  .object({
    code: roleCode,
    nameEn: label,
    nameAr: label,
    active: z.boolean(),
    allSites: z.boolean(),
    siteWideView: z.boolean(),
    topApprover: z.boolean(),
    adminGrantOnly: z.boolean(),
    signupOffered: z.boolean(),
    isDefault: z.boolean(),
    claimScope: z.enum(['none', 'global', 'factory', 'department']),
    sortOrder: z.number().int().min(0).max(100_000),
    capabilities: z.array(z.string().trim().min(1).max(60)).max(200),
  })
  .strict();

export type ConfigRole = z.infer<typeof configRole>;
