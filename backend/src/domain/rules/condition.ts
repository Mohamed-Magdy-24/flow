import { z } from 'zod';

/**
 * A rule condition: a fact the rule reads, an operator, and the value it compares against.
 * Conditions are what make a rule about a paper instead of about a permission: an approval
 * up to 50,000, a voucher at the treasury stage, a paper from the accounts department.
 *
 * The facts are a closed set on purpose. A condition can only read what the evaluation context
 * carries, so a rule can never reach into a table, a screen or another request.
 */
export const CONDITION_FACTS = [
  'paper.amount',
  'paper.type',
  'paper.department',
  'paper.factory',
  'paper.status',
  'paper.creator',
  'paper.step',
  'person.id',
  'person.role',
  'person.department',
  'person.factory',
  'now',
] as const;

export type ConditionFact = (typeof CONDITION_FACTS)[number];

export const CONDITION_OPS = ['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'in', 'notIn', 'isNull', 'notNull'] as const;

export type ConditionOp = (typeof CONDITION_OPS)[number];

export type ConditionValue = string | number | readonly (string | number)[];

export interface ConditionLeaf {
  readonly fact: ConditionFact;
  readonly op: ConditionOp;
  /** Absent for isNull and notNull. A list for in and notIn. */
  readonly value?: ConditionValue;
}

export interface ConditionAll {
  readonly all: readonly Condition[];
}

export interface ConditionAny {
  readonly any: readonly Condition[];
}

export type Condition = ConditionLeaf | ConditionAll | ConditionAny;

const OPS_WITHOUT_VALUE: readonly ConditionOp[] = ['isNull', 'notNull'];

const scalar = z.union([z.string(), z.number()]);

const leafSchema = z
  .object({
    fact: z.enum(CONDITION_FACTS),
    op: z.enum(CONDITION_OPS),
    value: z.union([scalar, z.array(scalar).min(1).max(50)]).optional(),
  })
  .strict()
  .refine((v) => OPS_WITHOUT_VALUE.includes(v.op) === (v.value === undefined), {
    message: 'Give a value unless the operator is isNull or notNull',
  })
  .refine((v) => (v.op !== 'in' && v.op !== 'notIn') || Array.isArray(v.value), {
    message: 'in and notIn take a list of values',
  });

/** The stored shape of a condition. Used by the rules API before a rule is written. */
export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    leafSchema,
    z.object({ all: z.array(conditionSchema).min(1).max(20) }).strict(),
    z.object({ any: z.array(conditionSchema).min(1).max(20) }).strict(),
  ]),
);

/** What a condition may read: the paper it is about, the person asking, and the moment. */
export interface PaperFacts {
  readonly id: string;
  readonly siteId: string;
  readonly departmentId: string | null;
  readonly documentTypeId: string;
  readonly status: string;
  readonly creatorId: string;
  readonly amount: number | null;
  readonly stepNo: number | null;
}

export interface PersonFacts {
  readonly id: string;
  readonly roles: readonly string[];
  readonly departmentId: string | null;
  readonly siteIds: readonly string[];
}

export interface ConditionContext {
  readonly person: PersonFacts;
  readonly paper: PaperFacts | null;
  /** ISO timestamp the evaluation happens at. An expired rule is not read at all. */
  readonly now: string;
}

type FactValue = string | number | null | readonly string[];

function factValue(fact: ConditionFact, ctx: ConditionContext): FactValue {
  switch (fact) {
    case 'paper.amount':
      return ctx.paper?.amount ?? null;
    case 'paper.type':
      return ctx.paper?.documentTypeId ?? null;
    case 'paper.department':
      return ctx.paper?.departmentId ?? null;
    case 'paper.factory':
      return ctx.paper?.siteId ?? null;
    case 'paper.status':
      return ctx.paper?.status ?? null;
    case 'paper.creator':
      return ctx.paper?.creatorId ?? null;
    case 'paper.step':
      return ctx.paper?.stepNo ?? null;
    case 'person.id':
      return ctx.person.id;
    case 'person.role':
      return ctx.person.roles;
    case 'person.department':
      return ctx.person.departmentId;
    case 'person.factory':
      return ctx.person.siteIds;
    case 'now':
      return ctx.now;
  }
}

const asNumber = (v: unknown): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
  return null;
};

const sameValue = (a: string | number, b: string | number): boolean => {
  if (typeof a === 'number' || typeof b === 'number') return asNumber(a) === asNumber(b);
  return a === b;
};

const ordered = (a: string | number, b: string | number): number | null => {
  const na = asNumber(a);
  const nb = asNumber(b);
  if (na !== null && nb !== null) return na - nb;
  if (typeof a === 'string' && typeof b === 'string') {
    const da = Date.parse(a);
    const db = Date.parse(b);
    if (!Number.isNaN(da) && !Number.isNaN(db)) return da - db;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  return null;
};

function leafHolds(leaf: ConditionLeaf, ctx: ConditionContext): boolean {
  const fact = factValue(leaf.fact, ctx);
  if (leaf.op === 'isNull') return fact === null || (Array.isArray(fact) && fact.length === 0);
  if (leaf.op === 'notNull') return fact !== null && !(Array.isArray(fact) && fact.length === 0);
  if (fact === null) return false;
  const value = leaf.value;
  if (value === undefined) return false;
  const list: readonly (string | number)[] = Array.isArray(value) ? value : [value];
  const first = list[0] as string | number;
  const facts: readonly (string | number)[] = Array.isArray(fact) ? (fact as readonly (string | number)[]) : [fact as string | number];
  switch (leaf.op) {
    case 'eq':
      return facts.some((f) => sameValue(f, first));
    case 'neq':
      return !facts.some((f) => sameValue(f, first));
    case 'lt':
    case 'lte':
    case 'gt':
    case 'gte': {
      const cmp = ordered(facts[0] as string | number, first);
      if (cmp === null) return false;
      if (leaf.op === 'lt') return cmp < 0;
      if (leaf.op === 'lte') return cmp <= 0;
      if (leaf.op === 'gt') return cmp > 0;
      return cmp >= 0;
    }
    case 'in':
      return facts.some((f) => list.some((w) => sameValue(f, w)));
    case 'notIn':
      return !facts.some((f) => list.some((w) => sameValue(f, w)));
  }
}

/** Does the condition hold for this paper, this person, this moment? */
export function conditionHolds(condition: Condition, ctx: ConditionContext): boolean {
  if ('all' in condition) return condition.all.every((c) => conditionHolds(c, ctx));
  if ('any' in condition) return condition.any.some((c) => conditionHolds(c, ctx));
  return leafHolds(condition, ctx);
}

/** How many facts a condition reads. A rule with more of them is the more specific rule. */
export function conditionTerms(condition: Condition | null): number {
  if (!condition) return 0;
  if ('all' in condition) return condition.all.reduce((n, c) => n + conditionTerms(c), 0);
  if ('any' in condition) return condition.any.reduce((n, c) => n + conditionTerms(c), 0);
  return 1;
}
