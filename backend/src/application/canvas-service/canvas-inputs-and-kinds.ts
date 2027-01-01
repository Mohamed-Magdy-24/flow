import { z } from 'zod';


export const nodeInput = z
  .object({
    // A node the client already has sends its id; a new one sends any temporary id so its edges can
    // point at it. The saved canvas comes back with real ids.
    id: z.string().min(1).max(64).optional(),
    kind: z.string().min(2).max(32),
    label: z.string().trim().min(1).max(80),
    icon: z.string().trim().min(1).max(40).default('circle'),
    posX: z.number().min(-100_000).max(100_000),
    posY: z.number().min(-100_000).max(100_000),
    ownerKind: z.enum(['account', 'role', 'none']).default('none'),
    ownerUserId: z.string().uuid().nullable().optional(),
    ownerRole: z.string().trim().max(40).nullable().optional(),
    stepNo: z.number().int().min(0).max(99).nullable().optional(),
    config: z.record(z.string(), z.unknown()).default({}),
    condition: z
      .object({
        field: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/),
        op: z.enum(['gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'contains']),
        value: z.string().trim().min(1).max(200),
      })
      .strict()
      .nullable()
      .optional(),
    // Server-computed and ignored on save: a client that loads a board and sends it back carries it,
    // and the holder is never something the board decides.
    stageGrant: z.unknown().optional(),
    ownerName: z.string().nullable().optional(),
  })
  .strict();

export const edgeInput = z
  .object({ from: z.string().min(1).max(64), to: z.string().min(1).max(64), branch: z.enum(['true', 'false']).nullable().optional() })
  .strict();

export const canvasInput = z
  .object({
    nodes: z.array(nodeInput).max(80),
    edges: z.array(edgeInput).max(200),
  })
  .strict();

export type CanvasInput = z.infer<typeof canvasInput>;

export function spawnsOf(config: {[key: string]: unknown}): { typeCode: string; required: boolean }[] {
  const raw = config.spawns;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is { typeCode?: unknown; required?: unknown } => typeof x === 'object' && x !== null)
    .map((x) => ({ typeCode: typeof x.typeCode === 'string' ? x.typeCode : '', required: x.required === true }))
    .filter((x) => x.typeCode.length > 0);
}

// A signing card and a review card are one step kind to the engine and differ in whether the holder
// must sign. 'approval' stays for boards saved before the split.
export const CYCLE_KINDS = ['trigger', 'approval', 'action', 'subflow', 'sign', 'review', 'paper'];

export const TYPE_KINDS = ['field_group', 'attachment', 'cycle_link'];
