import type { Branch } from './cycle-condition.js';

/**
 * A subflow node: a stage that invokes another paper type's whole cycle. The paper that reaches
 * it waits there while a linked paper of the named type runs its own route; that paper's outcome
 * chooses the side the waiting paper leaves by — completion down the true side, a return or a
 * cancellation down the false side. The target is data the GM and CFO set on the node, so no type
 * code is written in the source.
 */

/** How deep subflows may nest. A chain deeper than this is a configuration error, not a route. */
export const MAX_SUBFLOW_DEPTH = 5;

const TYPE_CODE = /^[A-Z0-9_]{1,24}$/;

/** The paper type a subflow node invokes, read from its config; null when the node names none. */
export function subflowTypeCode(config: {[key: string]: unknown} | null | undefined): string | null {
  const raw = config?.subflowTypeCode;
  if (typeof raw !== 'string') return null;
  const code = raw.trim();
  return TYPE_CODE.test(code) ? code : null;
}

/**
 * Which side a linked paper's state sends its waiting parent down, or null while the linked
 * paper is still moving. A return is a rejection: the parent leaves by the false side at once
 * rather than waiting on a paper its writer may or may not send again.
 */
export function subflowOutcome(status: string): Branch | null {
  switch (status) {
    case 'APPROVED':
    case 'AT_PURCHASING':
    case 'PAID':
      return 'true';
    case 'RETURNED':
    case 'RETURNED_TO_ADMIN':
    case 'CANCELLED':
      return 'false';
    default:
      return null;
  }
}

/**
 * The cycle a set of subflow references forms, as the path of type codes that closes it, or null
 * when the references are a tree. `references` maps a paper type to the types its cycle invokes;
 * a type that invokes itself, directly or through others, can never finish, so the canvas that
 * would create the loop is refused at save instead of stranding papers at runtime.
 */
export function subflowCycle(references: ReadonlyMap<string, readonly string[]>): string[] | null {
  const state = new Map<string, 'visiting' | 'done'>();
  const path: string[] = [];
  const walk = (code: string): string[] | null => {
    const seen = state.get(code);
    if (seen === 'done') return null;
    if (seen === 'visiting') return [...path.slice(path.indexOf(code)), code];
    state.set(code, 'visiting');
    path.push(code);
    for (const next of references.get(code) ?? []) {
      const cycle = walk(next);
      if (cycle) return cycle;
    }
    path.pop();
    state.set(code, 'done');
    return null;
  };
  for (const code of references.keys()) {
    const cycle = walk(code);
    if (cycle) return cycle;
  }
  return null;
}

/** Whether one more level of nesting stays inside the depth a subflow chain may reach. */
export function subflowDepthAllowed(ancestors: number): boolean {
  return ancestors + 1 <= MAX_SUBFLOW_DEPTH;
}
