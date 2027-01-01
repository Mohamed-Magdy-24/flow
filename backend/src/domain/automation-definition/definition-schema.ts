import { z } from 'zod';
import { AUTOMATION_LIMITS, AUTOMATION_NODE_KINDS, type AutomationNodeKind, type AutomationReason } from '../automation-policy.js';

export const AUTOMATION_DEFINITION_VERSION = 1;

export type ConditionComparison = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'in' | 'empty' | 'notEmpty';

export interface ConditionLeaf {
  readonly field: string;
  readonly cmp: ConditionComparison;
  readonly value?: string | readonly string[] | null;
}

export type Condition =
  | { readonly op: 'and' | 'or'; readonly items: readonly Condition[] }
  | { readonly op: 'not'; readonly item: Condition }
  | ConditionLeaf;

export const conditionLeafSchema = z
  .object({
    field: z.string().min(1).max(120),
    cmp: z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'in', 'empty', 'notEmpty']),
    value: z.union([z.string().max(400), z.array(z.string().max(400)).max(50), z.null()]).optional(),
  })
  .strict();

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.object({ op: z.enum(['and', 'or']), items: z.array(conditionSchema).min(1).max(20) }).strict(),
    z.object({ op: z.literal('not'), item: conditionSchema }).strict(),
    conditionLeafSchema,
  ]),
);

export type EdgeWhen = 'true' | 'false' | 'body' | 'done';

export interface DefinitionNode {
  readonly id: string;
  readonly kind: AutomationNodeKind;
  readonly labelEn: string;
  readonly labelAr: string;
  readonly x: number;
  readonly y: number;
  readonly config: {[key: string]: unknown};
}

export interface DefinitionEdge {
  readonly from: string;
  readonly to: string;
  readonly when: EdgeWhen | null;
}

export interface AutomationDefinition {
  readonly version: number;
  readonly nodes: readonly DefinitionNode[];
  readonly edges: readonly DefinitionEdge[];
}

export interface DefinitionIssue {
  readonly code: AutomationReason;
  readonly nodeId?: string;
  readonly detail?: string; readonly severity?: 'warning';
}

export const nodeSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_-]{1,40}$/),
    kind: z.enum(AUTOMATION_NODE_KINDS),
    labelEn: z.string().max(80).default(''),
    labelAr: z.string().max(80).default(''),
    x: z.number().finite(),
    y: z.number().finite(),
    config: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

export const edgeSchema = z
  .object({
    from: z.string().min(1).max(40),
    to: z.string().min(1).max(40),
    when: z.enum(['true', 'false', 'body', 'done']).nullable().default(null),
  })
  .strict();

export const definitionSchema = z
  .object({
    version: z.number().int().min(1),
    nodes: z.array(nodeSchema).min(1).max(AUTOMATION_LIMITS.maxNodes),
    edges: z.array(edgeSchema).max(AUTOMATION_LIMITS.maxNodes * 2),
  })
  .strict();

export const templateText = z.string().max(4000);

export const triggerConfigSchema = z
  .object({
    type: z.enum([
      'paper_created',
      'paper_submitted',
      'stage_approved',
      'stage_returned',
      'paper_status',
      'deadline_passed',
      'field_changed',
      'webhook',
      'schedule',
    ]),
    /** A filter the event must pass before a run is created. */
    condition: conditionSchema.nullable().optional(),
    /** paper_status: the statuses that count. Chosen from the type's own status list in the UI. */
    statuses: z.array(z.string().max(60)).max(60).optional(),
    /** field_changed: the field whose change counts. */
    field: z.string().max(120).optional(),
    /** schedule: how often the slot opens. */
    schedule: z
      .union([
        z.object({ kind: z.literal('every_minutes'), minutes: z.number().int().min(5).max(10_080) }).strict(),
        z.object({ kind: z.literal('daily'), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }).strict(),
      ])
      .optional(),
    /** paper_* and stage_*: only papers of these types. Empty means every type. */
    typeCodes: z.array(z.string().max(20)).max(60).optional(),
  })
  .strict();

export const createPaperConfig = z
  .object({
    action: z.literal('create_paper'),
    typeCode: z.string().min(1).max(20),
    siteFrom: z.enum(['trigger', 'fixed']),
    siteId: z.string().uuid().nullable().optional(),
    creatorFrom: z.enum(['trigger_actor', 'acting_account', 'fixed']),
    creatorId: z.string().uuid().nullable().optional(),
    summary: templateText,
    amount: templateText.nullable().optional(),
    currency: templateText.nullable().optional(),
    /** Values mapped onto the new paper's own fields, keyed by the type's field keys. */
    values: z.record(z.string().max(120), templateText).default({}),
    /** Raise it and send it on in the same step, or leave it as a draft. */
    submit: z.boolean().default(false),
  })
  .strict();


/**
 * Which paper an action works on. His template model: the canvas belongs to a paper TYPE, so a
 * reference is instance-relative by default - the paper in this run - or an upstream node's output.
 * A hand-picked paper survives only as an explicit `fixed` reference, and it says so in the config.
 */
export const paperRefSchema = z.discriminatedUnion('ref', [
  z.object({ ref: z.literal('run_paper') }).strict(),
  z.object({ ref: z.literal('node'), nodeId: z.string().min(1).max(40) }).strict(),
  z.object({ ref: z.literal('fixed'), documentId: z.string().uuid() }).strict(),
]);

/** A target as a saved definition may carry it: the old two strings, or a reference. */
const targetSchema = z.union([z.enum(['trigger_paper', 'created_paper']), paperRefSchema]);

export type PaperRef = z.infer<typeof paperRefSchema>;
export const setFieldConfig = z
  .object({
    action: z.literal('set_field'),
    target: targetSchema,
    field: z.string().min(1).max(120),
    value: templateText,
  })
  .strict();

export const assignStageConfig = z
  .object({
    action: z.literal('assign_stage'),
    target: targetSchema,
    toUserId: z.string().uuid().nullable().optional(),
    toRole: z.string().max(60).nullable().optional(),
  })
  .strict();

export const decideConfig = z
  .object({
    action: z.literal('decide'),
    target: targetSchema,
    decision: z.enum(['approve', 'return']),
    comment: templateText.optional(),
  })
  .strict();

export const webhookConfig = z
  .object({
    action: z.literal('webhook'),
    url: z.string().url().max(2000),
    method: z.enum(['POST', 'PUT', 'PATCH']).default('POST'),
    headers: z.record(z.string().max(80), z.string().max(1000)).default({}),
    /** Sealed header map (migration 124): stored definitions carry masked names in `headers` plus this cipher; editors never send or receive it. */
    headersCipher: z.string().max(65_536).nullable().optional(),
    /** Written once, sealed with the installation key, never returned. */
    secret: z.string().max(4000).nullable().optional(),
    timeoutMs: z.number().int().min(AUTOMATION_LIMITS.minTimeoutMs).max(AUTOMATION_LIMITS.maxTimeoutMs).optional(),
    body: z.string().max(20_000).default('{}'),
  })
  .strict();
