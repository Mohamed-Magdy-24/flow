import { z } from 'zod';
import { departmentName, roleCode, siteCode, typeCode } from './configuration-fields.js';
import { normalizeEmail, normalizeFullName } from './identity-text.js';

/**
 * Accounts in the configuration file: who travels to another installation,
 * by email and natural keys only — no ids and no passwords, so a file
 * cannot leak a sign-in. A capability override travels with its account,
 * scoped by factory code or by the department it is limited to.
 */
/** A department reference: a department has no code, so it is named by its factory and its English name. */
export const configDepartmentRef = z.object({ siteCode, nameEn: departmentName }).strict();

export const configCapability = z
  .object({
    capability: z.string().trim().min(1).max(60),
    effect: z.enum(['allow', 'deny']),
    /** The factory the override is limited to; null means everywhere. */
    siteCode: siteCode.nullable(),
    /** The department it is limited to (the departments.* capabilities); null means not department-scoped. */
    department: configDepartmentRef.nullable(),
    expiresAt: z.string().datetime().nullable(),
  })
  .strict();

export const configAccount = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail),
    fullName: z.string().trim().min(1).max(120).transform(normalizeFullName),
    locale: z.enum(['en', 'ar']),
    department: configDepartmentRef.nullable(),
    siteCodes: z.array(siteCode).max(50),
    roleCodes: z.array(roleCode).max(20),
    typeCodes: z.array(typeCode).max(100),
    capabilities: z.array(configCapability).max(200),
  })
  .strict();

export type ConfigAccount = z.infer<typeof configAccount>;
export type ConfigCapability = z.infer<typeof configCapability>;
export type ConfigDepartmentRef = z.infer<typeof configDepartmentRef>;
