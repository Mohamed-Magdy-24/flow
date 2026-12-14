import { z } from 'zod';
import {
  AUTOMATION_LIMITS,
  AUTOMATION_NODE_KINDS,
  type AutomationNodeKind,
  type AutomationReason,
  type AutomationTriggerType,
} from './automation-policy.js';

/**
 * The shape of one version of an automation: nodes and edges, the same soft cards joined by edges the
 * two existing canvases use, plus the configuration each card carries.
 *
 * This file only knows the vocabulary of the engine. Which document type, stage, status or field a
 * node names is checked by the service against the installation's own data when the version is
 * published, so nothing about a customer's configuration is written here.
 */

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

const conditionLeafSchema = z
  .object({
    field: z.string().min(1).max(120),
    cmp: z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'in', 'empty', 'notEmpty']),
    value: z.union([z.string().max(400), z.array(z.string().max(400)).max(50), z.null()]).optional(),
  })
  .strict();

const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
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
  readonly config: Record<string, unknown>;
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
  readonly detail?: string;
}

const nodeSchema = z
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

const edgeSchema = z
  .object({
    from: z.string().min(1).max(40),
    to: z.string().min(1).max(40),
    when: z.enum(['true', 'false', 'body', 'done']).nullable().default(null),
  })
  .strict();

const definitionSchema = z
  .object({
    version: z.number().int().min(1),
    nodes: z.array(nodeSchema).min(1).max(AUTOMATION_LIMITS.maxNodes),
    edges: z.array(edgeSchema).max(AUTOMATION_LIMITS.maxNodes * 2),
  })
  .strict();

// ------------------------------------------------------------------ node configuration

const templateText = z.string().max(4000);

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

const createPaperConfig = z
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

const setFieldConfig = z
  .object({
    action: z.literal('set_field'),
    target: z.enum(['trigger_paper', 'created_paper']),
    field: z.string().min(1).max(120),
    value: templateText,
  })
  .strict();

const assignStageConfig = z
  .object({
    action: z.literal('assign_stage'),
    target: z.enum(['trigger_paper', 'created_paper']),
    toUserId: z.string().uuid().nullable().optional(),
    toRole: z.string().max(60).nullable().optional(),
  })
  .strict();

const decideConfig = z
  .object({
    action: z.literal('decide'),
    target: z.enum(['trigger_paper', 'created_paper']),
    decision: z.enum(['approve', 'return']),
    comment: templateText.optional(),
  })
  .strict();

const webhookConfig = z
  .object({
    action: z.literal('webhook'),
    url: z.string().url().max(2000),
    method: z.enum(['POST', 'PUT', 'PATCH']).default('POST'),
    headers: z.record(z.string().max(80), z.string().max(1000)).default({}),
    /** Written once, sealed with the installation key, never returned. */
    secret: z.string().max(4000).nullable().optional(),
    timeoutMs: z.number().int().min(AUTOMATION_LIMITS.minTimeoutMs).max(AUTOMATION_LIMITS.maxTimeoutMs).optional(),
    body: z.string().max(20_000).default('{}'),
  })
  .strict();

const notifyConfig = z
  .object({
    action: z.literal('notify'),
    audience: z.enum(['owner', 'creator', 'step_holder', 'user', 'role']),
    userId: z.string().uuid().nullable().optional(),
    role: z.string().max(60).nullable().optional(),
    subjectEn: templateText,
    subjectAr: templateText,
    bodyEn: templateText,
    bodyAr: templateText,
  })
  .strict();

const startWorkflowConfig = z
  .object({
    action: z.literal('start_workflow'),
    workflowId: z.string().uuid(),
  })
  .strict();

export const actionConfigSchema = z.discriminatedUnion('action', [
  createPaperConfig,
  setFieldConfig,
  assignStageConfig,
  decideConfig,
  webhookConfig,
  notifyConfig,
  startWorkflowConfig,
]);

export const waitConfigSchema = z
  .object({
    kind: z.enum(['duration', 'until']),
    seconds: z.number().int().min(0).max(AUTOMATION_LIMITS.maxWaitSeconds).optional(),
    at: templateText.optional(),
  })
  .strict();

export const loopConfigSchema = z
  .object({
    items: z.string().min(1).max(200),
    maxIterations: z.number().int().min(1).max(AUTOMATION_LIMITS.maxLoopIterations),
  })
  .strict();

export type TriggerConfig = z.infer<typeof triggerConfigSchema>;
export type ActionConfig = z.infer<typeof actionConfigSchema>;
export type WaitConfig = z.infer<typeof waitConfigSchema>;
export type LoopConfig = z.infer<typeof loopConfigSchema>;

// ------------------------------------------------------------------ field references and templates

const PAPER_COLUMNS = new Set([
  'id',
  'number',
  'amount',
  'currency',
  'status',
  'step',
  'typeCode',
  'siteId',
  'departmentId',
  'creatorId',
  'summary',
]);

const TRIGGER_FIELDS = new Set(['fromStatus', 'toStatus', 'step', 'actorId', 'type', 'field', 'value', 'kind']);

/**
 * A field reference names either a column of the paper, one of the paper's own form fields, something
 * the trigger carried, something the event carried, or a value the run keeps. The form field keys are
 * not written here: they come from the document type's stored schema and are checked at publish.
 */
export function isKnownFieldRef(ref: string): boolean {
  if (ref.startsWith('paper.field.')) return /^paper\.field\.[a-z][a-zA-Z0-9]*$/.test(ref);
  if (ref.startsWith('paper.')) return PAPER_COLUMNS.has(ref.slice('paper.'.length));
  if (ref.startsWith('trigger.')) return TRIGGER_FIELDS.has(ref.slice('trigger.'.length));
  if (ref.startsWith('event.')) return /^event\.[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(ref);
  if (ref.startsWith('run.vars.')) return /^run\.vars\.[a-z][a-zA-Z0-9_]*$/.test(ref);
  return false;
}

/** Every {{path}} a text carries, in order. */
export function templatePaths(text: string): string[] {
  return [...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]!);
}

/** The form-field keys a definition refers to, so the service can check them against the type. */
export function referencedFieldKeys(definition: AutomationDefinition): string[] {
  const keys = new Set<string>();
  const add = (value: string | null | undefined) => {
    if (!value) return;
    for (const path of templatePaths(value)) if (path.startsWith('paper.field.')) keys.add(path.slice('paper.field.'.length));
  };
  const addCondition = (c: Condition | null | undefined) => {
    if (!c) return;
    if ('op' in c && c.op !== 'not') {
      for (const item of c.items) addCondition(item);
      return;
    }
    if ('op' in c) {
      addCondition(c.item);
      return;
    }
    if (c.field.startsWith('paper.field.')) keys.add(c.field.slice('paper.field.'.length));
  };
  for (const node of definition.nodes) {
    const config = node.config as Record<string, unknown>;
    if (node.kind === 'trigger') addCondition(config.condition as Condition | null | undefined);
    if (node.kind === 'condition') addCondition(config.condition as Condition | null | undefined);
    if (node.kind === 'action') {
      add(config.summary as string | undefined);
      add(config.amount as string | undefined);
      add(config.currency as string | undefined);
      add(config.value as string | undefined);
      add(config.body as string | undefined);
      add(config.comment as string | undefined);
      add(config.subjectEn as string | undefined);
      add(config.subjectAr as string | undefined);
      add(config.bodyEn as string | undefined);
      add(config.bodyAr as string | undefined);
      const values = (config.values ?? {}) as Record<string, string>;
      for (const [key, value] of Object.entries(values)) {
        keys.add(key);
        add(value);
      }
      const field = config.field as string | undefined;
      if (typeof field === 'string' && field.startsWith('paper.field.')) keys.add(field.slice('paper.field.'.length));
    }
    if (node.kind === 'wait') add(config.at as string | undefined);
    if (node.kind === 'loop') {
      const items = config.items as string | undefined;
      if (items && items.startsWith('paper.field.')) keys.add(items.slice('paper.field.'.length));
    }
  }
  return [...keys];
}

// ------------------------------------------------------------------ structural validation

const outgoing = (definition: AutomationDefinition, from: string) => definition.edges.filter((e) => e.from === from);

function issuesOf(config: z.ZodTypeAny, raw: unknown, nodeId: string, code: AutomationReason): DefinitionIssue[] {
  const parsed = config.safeParse(raw);
  if (parsed.success) return [];
  return parsed.error.issues.map((i) => ({ code, nodeId, detail: i.path.join('.') || i.message }));
}

/**
 * Parses and checks a definition. The result is either a usable graph or the list of reasons it is not
 * one, each pointing at the node that carries it, so the canvas can show the card that is wrong.
 */
export function parseDefinition(raw: unknown): { definition: AutomationDefinition | null; issues: DefinitionIssue[] } {
  const shape = definitionSchema.safeParse(raw);
  if (!shape.success) {
    return {
      definition: null,
      issues: shape.error.issues.map((i) => ({ code: 'definition_invalid' as AutomationReason, detail: i.path.join('.') || i.message })),
    };
  }
  const definition = shape.data as AutomationDefinition;
  const issues: DefinitionIssue[] = [];
  const ids = new Set<string>();
  for (const node of definition.nodes) {
    if (ids.has(node.id)) issues.push({ code: 'definition_invalid', nodeId: node.id, detail: 'duplicate_id' });
    ids.add(node.id);
  }
  const triggers = definition.nodes.filter((n) => n.kind === 'trigger');
  if (triggers.length === 0) issues.push({ code: 'trigger_missing' });
  if (triggers.length > 1) for (const t of triggers.slice(1)) issues.push({ code: 'trigger_duplicate', nodeId: t.id });

  for (const edge of definition.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) issues.push({ code: 'edge_invalid', detail: `${edge.from}->${edge.to}` });
    if (edge.from === edge.to) issues.push({ code: 'edge_invalid', detail: 'self' });
  }

  // Which cards the trigger can reach. A card nothing leads to is one mistake, so it is reported
  // once, below, rather than also as the missing connector it does not have.
  const trigger0 = triggers[0];
  const reached = new Set<string>(trigger0 ? [trigger0.id] : []);
  if (trigger0) {
    const queue = [trigger0.id];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const edge of outgoing(definition, current)) {
        if (!reached.has(edge.to)) {
          reached.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
  }

  for (const node of definition.nodes) {
    const out = outgoing(definition, node.id);
    const reachable = reached.has(node.id);
    switch (node.kind) {
      case 'trigger':
        issues.push(...issuesOf(triggerConfigSchema, node.config, node.id, 'trigger_unknown'));
        if (reachable && out.filter((e) => e.when === null).length !== 1) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'trigger_out' });
        break;
      case 'condition':
        issues.push(...issuesOf(z.object({ condition: conditionSchema }).strict(), node.config, node.id, 'definition_invalid'));
        if (out.filter((e) => e.when === 'true').length !== 1 || out.filter((e) => e.when === 'false').length !== 1) {
          issues.push({ code: 'branch_incomplete', nodeId: node.id });
        }
        break;
      case 'action':
        issues.push(...issuesOf(z.object({ config: actionConfigSchema }).strict(), { config: node.config }, node.id, 'action_unknown'));
        if (reachable && out.filter((e) => e.when === null).length !== 1) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'action_out' });
        break;
      case 'wait':
        issues.push(...issuesOf(waitConfigSchema, node.config, node.id, 'definition_invalid'));
        if (reachable && out.filter((e) => e.when === null).length !== 1) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'wait_out' });
        break;
      case 'loop':
        issues.push(...issuesOf(loopConfigSchema, node.config, node.id, 'loop_unbounded'));
        if (out.filter((e) => e.when === 'body').length !== 1 || out.filter((e) => e.when === 'done').length !== 1) {
          issues.push({ code: 'loop_unbounded', nodeId: node.id, detail: 'body_done' });
        }
        break;
      case 'end':
        if (out.length > 0) issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'end_out' });
        break;
      default:
        issues.push({ code: 'node_unknown', nodeId: node.id });
    }
  }

  // What the trigger can never supply, refused here rather than at three in the morning: a board that
  // names a factory, a creator or a paper the event cannot carry always fails on its first run, and
  // nothing outside the definition can make it work. A webhook and a schedule carry no actor and no
  // paper; a deadline carries the paper but no actor.
  const triggerType = trigger0 ? ((trigger0.config ?? {}) as { type?: string }).type : undefined;
  const carriesActor = triggerType !== 'webhook' && triggerType !== 'schedule' && triggerType !== 'deadline_passed';
  const carriesPaper = triggerType !== 'webhook' && triggerType !== 'schedule';
  for (const node of definition.nodes) {
    if (node.kind !== 'action') continue;
    const config = (node.config ?? {}) as Record<string, unknown>;
    if (config.action === 'create_paper') {
      if (config.siteFrom === 'fixed' && !config.siteId) issues.push({ code: 'definition_invalid', nodeId: node.id, detail: 'site' });
      if (config.creatorFrom === 'fixed' && !config.creatorId) issues.push({ code: 'definition_invalid', nodeId: node.id, detail: 'creator' });
      if (config.creatorFrom === 'trigger_actor' && !carriesActor) issues.push({ code: 'account_unknown', nodeId: node.id, detail: 'trigger_actor' });
      if (config.siteFrom === 'trigger' && !carriesPaper) issues.push({ code: 'definition_invalid', nodeId: node.id, detail: 'trigger_paper' });
    }
    const usesTriggerPaper =
      (config.action === 'set_field' || config.action === 'assign_stage' || config.action === 'decide') && config.target === 'trigger_paper';
    if (usesTriggerPaper && !carriesPaper) issues.push({ code: 'paper_not_found', nodeId: node.id, detail: 'trigger' });
  }

  // Every node has to be reachable from the trigger, or it is a card that does nothing.
  if (trigger0) for (const node of definition.nodes) if (!reached.has(node.id)) issues.push({ code: 'node_unreachable', nodeId: node.id });

  issues.push(...loopShapeIssues(definition));
  // The definition comes back whenever it has a shape at all, with the issues alongside it. A draft
  // is a board somebody is still building: an unfinished card is a reason to refuse it at publish,
  // never a reason to throw the person's work away when they save. null means the shape itself could
  // not be read, so there is nothing to keep.
  return { definition, issues };
}

/**
 * A loop owns its body: the nodes reachable from its `body` edge without passing through the loop card
 * again, every one of which must come back to it. Nothing else may cycle, and a loop may not contain
 * another loop, so the number of times anything runs is always bounded and countable.
 */
function loopShapeIssues(definition: AutomationDefinition): DefinitionIssue[] {
  const issues: DefinitionIssue[] = [];
  const loops = definition.nodes.filter((n) => n.kind === 'loop');
  const loopIds = new Set(loops.map((l) => l.id));
  const inAnyBody = new Set<string>();

  for (const loop of loops) {
    const entry = definition.edges.find((e) => e.from === loop.id && e.when === 'body');
    if (!entry) continue;
    const body = new Set<string>();
    const queue = [entry.to];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === loop.id || body.has(current)) continue;
      body.add(current);
      for (const edge of definition.edges.filter((e) => e.from === current)) {
        if (edge.to !== loop.id) queue.push(edge.to);
      }
    }
    for (const id of body) {
      inAnyBody.add(id);
      if (loopIds.has(id)) issues.push({ code: 'loop_nested', nodeId: id });
    }
    // Every path through the body has to come back to the loop card, or the count is not the bound.
    const terminals = [...body].filter((id) => definition.edges.filter((e) => e.from === id).length === 0);
    for (const id of terminals) issues.push({ code: 'loop_unbounded', nodeId: id, detail: 'no_return' });
  }

  // A cycle anywhere else would run forever.
  const visiting = new Set<string>();
  const done = new Set<string>();
  const walk = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (done.has(id)) return false;
    visiting.add(id);
    for (const edge of definition.edges.filter((e) => e.from === id)) {
      if (loopIds.has(edge.to)) continue;
      if (walk(edge.to)) return true;
    }
    visiting.delete(id);
    done.add(id);
    return false;
  };
  for (const node of definition.nodes) {
    if (loopIds.has(node.id) || inAnyBody.has(node.id)) continue;
    if (walk(node.id)) {
      issues.push({ code: 'edge_invalid', nodeId: node.id, detail: 'cycle' });
      break;
    }
  }
  return issues;
}

/** The trigger a published version listens for, and its settings. */
export function triggerOf(definition: AutomationDefinition): { node: DefinitionNode; config: TriggerConfig } | null {
  const node = definition.nodes.find((n) => n.kind === 'trigger');
  if (!node) return null;
  const parsed = triggerConfigSchema.safeParse(node.config);
  if (!parsed.success) return null;
  return { node, config: parsed.data };
}

export type { AutomationTriggerType };
