import { z } from 'zod';
import { AUTOMATION_LIMITS, type AutomationReason } from '../automation-policy.js';
import { templateText, createPaperConfig, setFieldConfig, assignStageConfig, decideConfig, webhookConfig, triggerConfigSchema, conditionSchema } from './definition-schema.js';
import type { AutomationDefinition, Condition, DefinitionIssue } from './definition-schema.js';

export const notifyConfig = z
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

export const startWorkflowConfig = z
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

export const timedWaitConfig = z
  .object({
    kind: z.enum(['duration', 'until']),
    seconds: z.number().int().min(0).max(AUTOMATION_LIMITS.maxWaitSeconds).optional(),
    at: templateText.optional(),
  })
  .strict();

// A condition wait is not a sleep: the run keeps looking at the condition until it holds. It has no
// deadline of its own, only a bound on how long the engine will keep looking.
export const conditionWaitConfig = z
  .object({
    kind: z.literal('condition'),
    condition: conditionSchema,
    pollSeconds: z.number().int().min(2).max(3600).optional(),
    maxSeconds: z.number().int().min(1).max(AUTOMATION_LIMITS.maxWaitSeconds).optional(),
  })
  .strict();

export const waitConfigSchema = z.union([timedWaitConfig, conditionWaitConfig]);

// The approve box has no text of its own: the message is fixed. The one thing it may carry is the person
// who executes the paper in reality once it is approved.
export const approveConfigSchema = z
  .object({
    executorUserId: z.string().uuid().nullable().optional(),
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

export const PAPER_COLUMNS = new Set([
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

export const TRIGGER_FIELDS = new Set(['fromStatus', 'toStatus', 'step', 'actorId', 'type', 'field', 'value', 'kind']);

export function isKnownFieldRef(ref: string): boolean {
  if (ref.startsWith('paper.field.')) return /^paper\.field\.[a-z][a-zA-Z0-9]*$/.test(ref);
  if (ref.startsWith('paper.')) return PAPER_COLUMNS.has(ref.slice('paper.'.length));
  if (ref.startsWith('trigger.')) return TRIGGER_FIELDS.has(ref.slice('trigger.'.length));
  if (ref.startsWith('event.')) return /^event\.[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(ref);
  if (ref.startsWith('run.vars.')) return /^run\.vars\.[a-z][a-zA-Z0-9_]*$/.test(ref);
  return false;
}

export function templatePaths(text: string): string[] {
  return [...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)].map((m) => m[1]!);
}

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
    const config = node.config as {[key: string]: unknown};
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
      const values = (config.values ?? {}) as {[key: string]: string};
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

export const outgoing = (definition: AutomationDefinition, from: string) => definition.edges.filter((e) => e.from === from);

export function issuesOf(config: z.ZodTypeAny, raw: unknown, nodeId: string, code: AutomationReason): DefinitionIssue[] {
  const parsed = config.safeParse(raw);
  if (parsed.success) return [];
  return parsed.error.issues.map((i) => ({ code, nodeId, detail: i.path.join('.') || i.message }));
}
