import { z } from 'zod';
import { configDepartmentRef } from './configuration-accounts.js';
import { configEmail, roleCode, siteCode, typeCode } from './configuration-fields.js';
import { conditionSchema, type Condition } from './rules/condition.js';

/**
 * One manual access rule in the configuration file (#59): who it is about,
 * what they may or may not do, on what, under which condition. Generated
 * rules never travel — they are rewritten from the accounts, roles, paper
 * rights and stages the file already carries, so carrying them too would
 * only let a file disagree with itself. A rule about one named paper
 * never travels either: the file carries no documents, so the paper it
 * names does not exist where the file is read. Everything else is named
 * by natural key — a person by email, a factory or type by code, a
 * department by factory and name, a stage by cycle code and step number —
 * including inside the condition, where the facts that read an id in the
 * table (`paper.type`, `paper.factory`, `paper.department`,
 * `paper.creator`, `person.id`, `person.department`, `person.factory`)
 * carry that natural key in the file instead.
 */
export const configRuleSubject = z
  .object({
    kind: z.enum(['person', 'role', 'department', 'factory', 'everyone']),
    email: configEmail.nullable().default(null),
    roleCode: roleCode.nullable().default(null),
    department: configDepartmentRef.nullable().default(null),
    siteCode: siteCode.nullable().default(null),
  })
  .strict()
  .refine(
    (s) =>
      (s.kind === 'person') === (s.email !== null) &&
      (s.kind === 'role') === (s.roleCode !== null) &&
      (s.kind === 'department') === (s.department !== null) &&
      (s.kind === 'factory') === (s.siteCode !== null),
    'one subject',
  );

export const configRuleResource = z
  .object({
    kind: z.enum([
      'global', 'factory', 'ownFactories', 'department', 'ownDepartment',
      'documentType', 'step', 'field', 'report', 'screen', 'route',
    ]),
    siteCode: siteCode.nullable().default(null),
    department: configDepartmentRef.nullable().default(null),
    typeCode: typeCode.nullable().default(null),
    cycleCode: z.string().trim().min(1).max(60).nullable().default(null),
    stepNo: z.number().int().min(1).max(15).nullable().default(null),
    name: z.string().trim().min(1).max(80).nullable().default(null),
    counterpartSiteCode: siteCode.nullable().default(null),
  })
  .strict()
  .refine((r) => {
    const named = [r.siteCode, r.department, r.typeCode, r.cycleCode, r.stepNo, r.name, r.counterpartSiteCode]
      .filter((v) => v !== null).length;
    switch (r.kind) {
      case 'global':
      case 'ownFactories':
      case 'ownDepartment':
        return named === 0;
      case 'factory':
        return named === 1 && r.siteCode !== null;
      case 'department':
        return named === 1 && r.department !== null;
      case 'documentType':
        return named === 1 && r.typeCode !== null;
      case 'step':
        return named === 2 && r.cycleCode !== null && r.stepNo !== null;
      case 'field':
      case 'report':
      case 'screen':
        return named === 1 && r.name !== null;
      case 'route':
        return named === 2 && r.siteCode !== null && r.counterpartSiteCode !== null &&
          r.siteCode !== r.counterpartSiteCode;
    }
  }, 'resource shape');

export const configAccessRule = z
  .object({
    /** The rule's stable cited identity; a manual rule's code always opens `manual:`. */
    code: z.string().regex(/^manual:[^\s]{1,190}$/),
    subject: configRuleSubject,
    action: z.string().trim().min(1).max(60),
    resource: configRuleResource,
    condition: conditionSchema.nullable().default(null),
    effect: z.enum(['allow', 'deny']),
    hardDeny: z.boolean().default(false),
    priority: z.number().int().min(-1000).max(1000).default(0),
    expiresAt: z.string().datetime().transform((v) => new Date(v).toISOString()).nullable().default(null),
    note: z.string().trim().max(400).nullable().default(null),
  })
  .strict()
  .refine((r) => !r.hardDeny || r.effect === 'deny', 'hard deny is a deny')
  .refine(
    (r) => r.effect !== 'allow' || r.action !== 'documents.create' || r.resource.kind === 'documentType',
    'create names its type',
  );

export type ConfigAccessRule = z.infer<typeof configAccessRule>;
export type ConfigRuleSubject = z.infer<typeof configRuleSubject>;
export type ConfigRuleResource = z.infer<typeof configRuleResource>;
export type { Condition };
