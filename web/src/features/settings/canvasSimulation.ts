/**
 * A dry walk over the board being drawn: given sample values for the fields its conditions read,
 * which cards would a paper visit, and which side of each true/false branch would it take?
 *
 * It mirrors the two server evaluators (domain/cycle-condition.ts for a cycle stage's condition,
 * domain/automation-condition.ts for an automation condition) so the picture cannot promise a route
 * the engine would not take: a value that cannot be read is false, never a pass. It runs entirely in
 * the browser on the unsaved board - nothing is saved, sent or approved by trying a route here.
 */

export interface SimNode {
  id: string;
  kind: string;
  condition: {[key: string]: unknown} | null;
  config: {[key: string]: unknown};
}

export interface SimEdge {
  from: string;
  to: string;
  branch?: string | null;
}

export interface SimBoard {
  nodes: SimNode[];
  edges: SimEdge[];
}

export interface SimStep {
  nodeId: string;
  /** The side this card sent the paper down, when it has sides. */
  side: string | null;
  /** Index into board.edges of the link taken out of this card, or null where the walk stopped. */
  edgeIndex: number | null;
}

export type SimStop = 'end' | 'no-edge' | 'missing-side' | 'loop-limit' | 'empty';

export interface SimResult {
  steps: SimStep[];
  stop: SimStop;
  /** The side that had no link drawn, when the walk stopped for that reason. */
  missingSide: string | null;
}

const MAX_STEPS = 100;

const textOf = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

const numberOf = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const cleaned = String(value ?? '').replace(/,/g, '').trim();
  if (cleaned === '') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
};

/** One comparison, with the server's reading of it: text compares case-insensitively, numbers must parse. */
const compare = (left: unknown, cmp: string, right: unknown): boolean => {
  switch (cmp) {
    case 'empty':
      return textOf(left).trim() === '';
    case 'notEmpty':
      return textOf(left).trim() !== '';
    case 'contains':
      return textOf(left).toLowerCase().includes(textOf(right).toLowerCase());
    case 'in': {
      const list = Array.isArray(right)
        ? right.map((v) => textOf(v))
        : textOf(right).split(',').map((v) => v.trim()).filter((v) => v !== '');
      return list.some((candidate) => candidate.toLowerCase() === textOf(left).toLowerCase());
    }
    case 'eq':
      return textOf(left).toLowerCase() === textOf(right).toLowerCase();
    case 'neq':
      return textOf(left).toLowerCase() !== textOf(right).toLowerCase();
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const a = numberOf(left);
      const b = numberOf(right);
      if (a === null || b === null) return false;
      if (cmp === 'gt') return a > b;
      if (cmp === 'gte') return a >= b;
      if (cmp === 'lt') return a < b;
      return a <= b;
    }
    default:
      return false;
  }
};

type ConditionTree = {[key: string]: unknown};

/** An automation condition is a tree of leaves; a cycle condition is one leaf with `op` for the comparison. */
const evaluateTree = (condition: unknown, inputs: {[key: string]: string}): boolean => {
  if (!condition || typeof condition !== 'object') return true;
  const node = condition as ConditionTree;
  if (node.op === 'not') return !evaluateTree(node.item, inputs);
  if ((node.op === 'and' || node.op === 'or') && Array.isArray(node.items)) {
    const results = node.items.map((item) => evaluateTree(item, inputs));
    return node.op === 'and' ? results.every(Boolean) : results.some(Boolean);
  }
  if (typeof node.field !== 'string') return false;
  // A cycle leaf names its comparison `op`; an automation leaf names it `cmp`.
  const cmp = typeof node.cmp === 'string' ? node.cmp : typeof node.op === 'string' ? node.op : 'eq';
  return compare(inputs[node.field] ?? '', cmp, node.value);
};

/** The condition a card carries, wherever its canvas keeps it, or null when it has none. */
export const conditionOfNode = (node: SimNode): unknown => {
  if (node.condition && typeof node.condition === 'object' && typeof node.condition.field === 'string') return node.condition;
  const fromConfig = node.config?.condition;
  return fromConfig && typeof fromConfig === 'object' ? fromConfig : null;
};

/** True/false for a card with a condition; null for a card that simply passes the paper on. */
export const evaluateNode = (node: SimNode, inputs: {[key: string]: string}): boolean | null => {
  const condition = conditionOfNode(node);
  return condition === null ? null : evaluateTree(condition, inputs);
};

/** Every field the board's conditions read, in the order the cards ask for them - the sample inputs. */
export const conditionFields = (board: SimBoard): string[] => {
  const fields: string[] = [];
  // A subflow stage asks whether the linked paper completed; the sample value answers it
  // ('false' takes the false side, anything else the true side).
  for (const node of board.nodes) {
    if (node.kind !== 'subflow') continue;
    const code = node.config?.subflowTypeCode;
    const field = typeof code === 'string' && code ? `subflow:${code}` : 'subflow';
    if (!fields.includes(field)) fields.push(field);
  }
  const collect = (condition: unknown): void => {
    if (!condition || typeof condition !== 'object') return;
    const node = condition as ConditionTree;
    if (Array.isArray(node.items)) node.items.forEach(collect);
    if (node.item) collect(node.item);
    if (typeof node.field === 'string' && !fields.includes(node.field)) fields.push(node.field);
  };
  for (const node of board.nodes) collect(conditionOfNode(node));
  return fields;
};

/**
 * Walks the board the way the engine would: from the trigger, down the side each condition chooses.
 * A loop card takes its body once and then its exit, so a drawn loop is shown, not spun. The walk
 * stops where the drawing stops and says why, rather than inventing the rest of the route.
 */
export function simulate(board: SimBoard, inputs: {[key: string]: string}): SimResult {
  if (board.nodes.length === 0) return { steps: [], stop: 'empty', missingSide: null };
  const incoming = new Set(board.edges.map((e) => e.to));
  let current =
    board.nodes.find((n) => n.kind === 'trigger') ?? board.nodes.find((n) => !incoming.has(n.id)) ?? board.nodes[0]!;
  const steps: SimStep[] = [];
  const visits = new Map<string, number>();

  for (let guard = 0; guard < MAX_STEPS; guard += 1) {
    const seen = (visits.get(current.id) ?? 0) + 1;
    visits.set(current.id, seen);
    const outgoing = board.edges
      .map((edge, index) => ({ edge, index }))
      .filter(({ edge }) => edge.from === current.id);

    let side: string | null = null;
    const verdict = evaluateNode(current, inputs);
    if (current.kind === 'loop') side = seen === 1 ? 'body' : 'done';
    else if (current.kind === 'subflow') {
      const code = current.config?.subflowTypeCode;
      const answer = inputs[typeof code === 'string' && code ? `subflow:${code}` : 'subflow'] ?? '';
      side = answer.trim().toLowerCase() === 'false' ? 'false' : 'true';
    }
    else if (verdict !== null && outgoing.some(({ edge }) => edge.branch === 'true' || edge.branch === 'false')) {
      side = verdict ? 'true' : 'false';
    }

    if (outgoing.length === 0) {
      steps.push({ nodeId: current.id, side, edgeIndex: null });
      return { steps, stop: current.kind === 'end' ? 'end' : 'no-edge', missingSide: null };
    }
    const taken =
      side !== null
        ? outgoing.find(({ edge }) => edge.branch === side)
        : (outgoing.find(({ edge }) => !edge.branch) ?? outgoing[0]);
    if (!taken) {
      steps.push({ nodeId: current.id, side, edgeIndex: null });
      return { steps, stop: 'missing-side', missingSide: side };
    }
    steps.push({ nodeId: current.id, side, edgeIndex: taken.index });
    const next = board.nodes.find((n) => n.id === taken.edge.to);
    if (!next) return { steps, stop: 'no-edge', missingSide: null };
    current = next;
  }
  return { steps, stop: 'loop-limit', missingSide: null };
}
