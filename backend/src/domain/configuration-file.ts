import { approvalFieldsSchema, invalidApprovalField } from './approval-fields.js';
import { z } from 'zod';
import { formSchemaDef } from './form-schema.js';
import { RETURN_TARGETS } from './workflow.js';
import { attachmentSlotsSchema } from './paper-form.js';
import { normalizeEmail, normalizeFullName } from './identity-text.js';

/**
 * The configuration file: everything an administrator sets up, in one file that can be read into
 * another installation. It carries no ids, no passwords and no documents, so a file cannot leak a
 * sign-in or overwrite a paper. Every reference is a natural key (a factory code, a document type
 * code, an email address) because ids mean nothing in the installation the file is read into.
 */
export const CONFIG_FORMAT = 'flow.configuration';
export const CONFIG_VERSION = 1;

/** A catalogue code's shape; the import checks the code exists in this installation's catalogue. */
const roleCode = z.string().regex(/^[a-z][a-z0-9_]{1,59}$/, 'unknown role');
const siteCode = z.string().regex(/^[A-Z0-9]{1,8}$/);
const typeCode = z.string().regex(/^[A-Z]{2,6}$/);
const departmentName = z.string().trim().min(1).max(80);
const label = z.string().trim().min(1).max(80);

export const configStep = z
  .object({
    stepNo: z.number().int().min(1).max(15),
    /** Null when the stage is held by the named person instead of a role. */
    roleCode: roleCode.nullable().default(null),
    /** The named holder of this stage, by email: ids mean nothing across installations. */
    assigneeEmail: z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail).nullable().default(null),
    resolver: z.enum(['creator_department_manager', 'creator_factory_manager', 'fixed_role']),
    actionKind: z.enum(['approve', 'receive_and_approve', 'subflow']),
    returnTo: z.enum(RETURN_TARGETS as unknown as [string, ...string[]]),
    requiresSignature: z.boolean(),
    /** Distinct approvers the stage needs (#15); older files omit it and mean 1. */
    approvalQuorum: z.number().int().min(1).max(20).default(1),
  })
  .strict()
  .refine((s) => s.actionKind === 'subflow' || s.roleCode !== null || s.assigneeEmail !== null, 'holder');

export const configStatus = z
  .object({
    code: z.string().regex(/^[A-Z0-9_]{1,24}$/),
    kind: z.enum(['draft', 'stage', 'returned', 'returned_to_admin', 'at_purchasing', 'approved', 'paid', 'cancelled']),
    stepNo: z.number().int().min(1).nullable(),
    nameEn: label.nullable(),
    nameAr: label.nullable(),
    seq: z.number().int().min(1).max(40),
  })
  .strict();

export const configFactory = z
  .object({
    code: siteCode,
    nameEn: z.string().trim().min(1).max(120),
    nameAr: z.string().trim().min(1).max(120),
    address: z.string().trim().max(300).nullable(),
    active: z.boolean(),
  })
  .strict();

export const configDepartment = z.object({ siteCode, nameEn: departmentName, nameAr: departmentName }).strict();

export const configCycle = z
  .object({
    code: z.string().trim().min(1).max(60),
    name: z.string().trim().min(1).max(120),
    terminalState: z.enum(['APPROVED', 'AT_PURCHASING']),
    steps: z.array(configStep).min(1).max(15),
  })
  .strict();

export const configDocumentType = z
  .object({
    code: typeCode,
    nameEn: label,
    nameAr: label,
    numberingPrefix: z.string().trim().min(1).max(10),
    cycleCode: z.string().trim().min(1).max(60),
    enabled: z.boolean(),
    creatorRoles: z.array(roleCode).min(1).max(20),
    minAttachments: z.number().int().min(0).max(20),
    requiresSignature: z.boolean(),
    allowSelfPayment: z.boolean(),
    /** Which of its fields this type's approvers sign. Optional so older files leave existing selections alone. */
    approvalFields: approvalFieldsSchema.optional(),
    /** Named attachment slots. Optional so older files leave existing slots alone. */
    attachmentSlots: attachmentSlotsSchema.optional(),
    /** Where each signature prints, per role or per named person (by email). */
    signaturePlacements: z.array(z.object({
      subjectKind: z.enum(['role', 'person']),
      roleCode: roleCode.nullable().default(null),
      userEmail: z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail).nullable().default(null),
      anchor: z.string().trim().min(1).max(40),
    }).strict()).max(30).optional(),
    formSchema: formSchemaDef,
    statuses: z.array(configStatus).min(1).max(40),
  })
  .strict()
  .refine((type) => !type.approvalFields || !invalidApprovalField(type.approvalFields, type.formSchema.fields), { path: ['approvalFields'], message: 'unknown field' });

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

export const configBudget = z
  .object({
    siteCode,
    departmentNameEn: departmentName,
    typeCode,
    fiscalYear: z.number().int().min(2000).max(2100),
    allocated: z.number().min(0).max(1_000_000_000_000),
    currency: z.string().trim().length(3).toUpperCase(),
  })
  .strict();

export const configurationFile = z
  .object({
    format: z.literal(CONFIG_FORMAT),
    version: z.literal(CONFIG_VERSION),
    exportedAt: z.string().min(1),
    factories: z.array(configFactory).max(200),
    departments: z.array(configDepartment).max(1000),
    cycles: z.array(configCycle).max(200),
    documentTypes: z.array(configDocumentType).max(200),
    accounts: z.array(configAccount).max(2000),
    budgets: z.array(configBudget).max(5000),
  })
  .strict();

export type ConfigurationFile = z.infer<typeof configurationFile>;
export type ConfigStep = z.infer<typeof configStep>;
export type ConfigStatus = z.infer<typeof configStatus>;
export type ConfigFactory = z.infer<typeof configFactory>;
export type ConfigDepartment = z.infer<typeof configDepartment>;
export type ConfigCycle = z.infer<typeof configCycle>;
export type ConfigDocumentType = z.infer<typeof configDocumentType>;
export type ConfigAccount = z.infer<typeof configAccount>;
export type ConfigBudget = z.infer<typeof configBudget>;
export type ConfigCapability = z.infer<typeof configCapability>;
export type ConfigDepartmentRef = z.infer<typeof configDepartmentRef>;

/** The natural key of a department: its factory code and its English name, in one string. */
export const departmentKey = (siteCode: string, nameEn: string): string => `${siteCode}/${nameEn}`;

/** A cycle's version code is derived from its own content, so reading the same file twice reuses it instead of making another copy. */
export const cycleVersionCode = (code: string, fingerprint: string): string => `${code}@${fingerprint}`;
