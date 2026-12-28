import { approvalFieldsSchema, invalidApprovalField } from './approval-fields.js';
import { z } from 'zod';
import { formSchemaDef } from './form-schema.js';
import { RETURN_TARGETS } from './workflow.js';
import { attachmentSlotsSchema } from './paper-form.js';
import { normalizeEmail } from './identity-text.js';
import { configAutomation } from './configuration-automations.js';
import { configAccount } from './configuration-accounts.js';
import { configEmail, departmentName, label, roleCode, siteCode, typeCode } from './configuration-fields.js';
import { configRole } from './configuration-roles.js';
import { configPaperPermission } from './configuration-paper-permissions.js';
import { configDelegation } from './configuration-delegations.js';
import { configAccessRule } from './configuration-access-rules.js';
import { configRecurringPaper } from './configuration-recurring.js';
import { configSavedFilter } from './configuration-saved-filters.js';
import { configNotificationMute, configNotificationPrefs, configOutboundDestination, configSodRule } from './configuration-operations.js';
export { configNotificationMute, configNotificationPrefs, configOutboundDestination, configSodRule, notificationMuteKey, outboundDestinationKey, sodRuleKey } from './configuration-operations.js';
export type { ConfigNotificationMute, ConfigNotificationPrefs, ConfigOutboundDestination, ConfigSodRule } from './configuration-operations.js';

export { configRole } from './configuration-roles.js'; export type { ConfigRole } from './configuration-roles.js';
export { configPaperPermission, paperPermissionKey } from './configuration-paper-permissions.js'; export type { ConfigPaperPermission } from './configuration-paper-permissions.js';
export { configDelegation, delegationKey } from './configuration-delegations.js'; export type { ConfigDelegation } from './configuration-delegations.js';
export { configAccessRule } from './configuration-access-rules.js'; export type { ConfigAccessRule, ConfigRuleResource, ConfigRuleSubject } from './configuration-access-rules.js';
export { configRecurringPaper, recurringKey } from './configuration-recurring.js'; export type { ConfigRecurringPaper } from './configuration-recurring.js';
export { configSavedFilter, savedFilterKey, savedFilterShareKey } from './configuration-saved-filters.js'; export type { ConfigSavedFilter, ConfigSavedFilterParams, ConfigSavedFilterShare } from './configuration-saved-filters.js';
export { configAccount, configCapability, configDepartmentRef } from './configuration-accounts.js'; export type { ConfigAccount, ConfigCapability, ConfigDepartmentRef } from './configuration-accounts.js';

/**
 * The configuration file: everything an administrator sets up, in one file that can be read into
 * another installation. It carries no ids, no passwords and no documents, so a file cannot leak a
 * sign-in or overwrite a paper. Every reference is a natural key (a factory code, a document type
 * code, an email address) because ids mean nothing in the installation the file is read into.
 */
export const CONFIG_FORMAT = 'flow.configuration';
export const CONFIG_VERSION = 1;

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
    /** Stage view/edit matrix (#41): roles by code, people by email; older files omit it and mean empty. */
    stagePermissions: z
      .object({
        viewRoleCodes: z.array(roleCode).max(20).default([]),
        editRoleCodes: z.array(roleCode).max(20).default([]),
        viewEmails: z.array(z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail)).max(20).default([]),
        editEmails: z.array(z.string().trim().toLowerCase().email().max(254).transform(normalizeEmail)).max(20).default([]),
      })
      .strict()
      .default({ viewRoleCodes: [], editRoleCodes: [], viewEmails: [], editEmails: [] }),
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

/** The manager travels by email (#59): absent in an older file leaves the assignment alone, null clears it. */
export const configDepartment = z.object({ siteCode, nameEn: departmentName, nameAr: departmentName, managerEmail: configEmail.nullable().optional() }).strict();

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

/** One ETA tax code a factory invoices with; the issuer profile and its secret never travel. */
export const configEtaTaxCode = z
  .object({
    siteCode,
    code: z.string().regex(/^T([1-9]|1[0-9]|20)$/),
    subtype: z.string().trim().max(10).default(''),
    nameEn: z.string().trim().min(1).max(120),
    nameAr: z.string().trim().min(1).max(120),
    rate: z.number().min(0).max(999),
    active: z.boolean(),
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
    /** Auto-archive rule (#59); older files omit it and leave the rule alone. */
    archivePolicy: z.object({ autoArchiveDays: z.number().int().min(0).max(3650) }).strict().optional(),
    /** Automations (#59), secrets stripped, landing paused; older files omit them. */
    automations: z.array(configAutomation).max(200).optional(),
    /** ETA tax codes per factory (#59); older files omit them and leave the codes alone. */
    etaTaxCodes: z.array(configEtaTaxCode).max(5000).optional(),
    /** Role definitions with their capability bundles (#59); older files omit them and leave the catalogue alone. */
    roles: z.array(configRole).max(200).optional(),
    /** Paper rights per person and factory (#59); older files omit them and leave every right alone. */
    paperPermissions: z.array(configPaperPermission).max(20000).optional(),
    /** Live manual delegations (#59); older files omit them and leave every delegation alone. */
    delegations: z.array(configDelegation).max(5000).optional(),
    /** Manual access rules (#59); older files omit them and leave every rule alone. */
    accessRules: z.array(configAccessRule).max(5000).optional(),
    /** Recurring papers, landing paused (#59); older files omit them and leave every one alone. */
    recurringPapers: z.array(configRecurringPaper).max(5000).optional(),
    /** Saved filters with their shares (#59); older files omit them and leave every one alone. */
    savedFilters: z.array(configSavedFilter).max(5000).optional(),
    /** Outbound destinations, landing pending — approval never travels (#59); older files omit them. */
    outboundDestinations: z.array(configOutboundDestination).max(1000).optional(),
    /** Separation-of-duties rules, strengthen-only on import (#59); older files omit them. */
    sodRules: z.array(configSodRule).max(1000).optional(),
    /** Notification quiet hours per person, snooze excluded (#59); older files omit them. */
    notificationPrefs: z.array(configNotificationPrefs).max(5000).optional(),
    /** Notification mutes per person, additive, critical events excluded (#59); older files omit them. */
    notificationMutes: z.array(configNotificationMute).max(20000).optional(),
  })
  .strict();

export type ConfigurationFile = z.infer<typeof configurationFile>; export type ConfigStep = z.infer<typeof configStep>;
export type ConfigStatus = z.infer<typeof configStatus>; export type ConfigFactory = z.infer<typeof configFactory>;
export type ConfigDepartment = z.infer<typeof configDepartment>; export type ConfigCycle = z.infer<typeof configCycle>;
export type ConfigDocumentType = z.infer<typeof configDocumentType>; export type ConfigBudget = z.infer<typeof configBudget>;
export type ConfigEtaTaxCode = z.infer<typeof configEtaTaxCode>;

/** The natural key of a department: its factory code and its English name, in one string. */
export const departmentKey = (siteCode: string, nameEn: string): string => `${siteCode}/${nameEn}`;

/** A cycle's version code is derived from its own content, so reading the same file twice reuses it instead of making another copy. */
export const cycleVersionCode = (code: string, fingerprint: string): string => `${code}@${fingerprint}`;
