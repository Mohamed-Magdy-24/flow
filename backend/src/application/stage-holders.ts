import type pg from 'pg';
import type { Principal, StepContext } from '../domain/authorization.js';
import type { DocumentRow } from '../infrastructure/repositories/document-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { DelegationRepository } from '../infrastructure/repositories/delegation-repository.js';

/**
 * Who can hold a stage of a paper, in one place.
 *
 * The route check, the "holding it" panel, the reminders and the reassignment list all ask this
 * question, and they used to answer it differently: the panel read the stage's rules and the active
 * delegations, while the route check counted only the role's holders at the factory. A stage the CFO
 * had granted to one person, or that a manager on leave had delegated, was refused at submit with
 * "would reach nobody" while the paper's own screen named the holder. One function, every caller.
 *
 * The exclusions are the same ones the decision itself applies, because a holder nobody may act as is
 * not a holder: the paper's creator, and anyone who already decided this revision.
 */
export interface StageHolder {
  readonly id: string;
  /** Set when the person holds the stage as somebody's delegate, so a screen can say whose. */
  readonly delegatorId?: string;
}

export interface StageHolderDeps {
  readonly users: UserRepository;
  readonly delegations: DelegationRepository;
}

/** The role a stage's rules name, and the people granted it by name. Empty role means the step's own. */
export async function stageGrant(
  db: pg.Pool | pg.PoolClient,
  stepId: string | null | undefined,
): Promise<{ roleCode: string | null; personIds: string[] }> {
  if (!stepId) return { roleCode: null, personIds: [] };
  const r = await db.query(
    `SELECT subject_kind, subject_role_code, subject_user_id FROM access_rules
      WHERE resource_step_id = $1 AND action = 'documents.approve' AND effect = 'allow'
        AND subject_kind IN ('role', 'person') AND (expires_at IS NULL OR expires_at > now())`,
    [stepId],
  );
  const role = r.rows.find((x) => x.subject_kind === 'role')?.subject_role_code as string | undefined;
  const personIds = r.rows.filter((x) => x.subject_kind === 'person').map((x) => x.subject_user_id as string);
  return { roleCode: role ?? null, personIds };
}

/**
 * Everyone who could act on this stage now, and whether the only person the stage resolves to is the
 * paper's own creator - the one case the product must refuse rather than accept and strand.
 */
export async function resolveStageHolders(
  db: pg.Pool | pg.PoolClient,
  deps: StageHolderDeps,
  doc: DocumentRow,
  step: { id?: string | null; roleCode: string; resolver: string },
  ctx: StepContext,
): Promise<{ holders: StageHolder[]; onlyCreatorHolds: boolean; namedElsewhere: string[] }> {
  const granted = await stageGrant(db, step.id);
  const roleCode = granted.roleCode ?? step.roleCode;
  const roleHolders =
    step.resolver === 'creator_department_manager'
      ? ctx.departmentManagerId
        ? [ctx.departmentManagerId]
        : []
      : await deps.users.listByRoleAtSite(db, roleCode, doc.siteId);
  const named = [...new Set([...roleHolders, ...granted.personIds])];
  const excluded = (id: string) => id === doc.creatorId || ctx.priorApproverIds.includes(id);
  const eligible = named.filter((id) => !excluded(id));
  const holders: StageHolder[] = eligible.map((id) => ({ id }));
  // An active delegate of a holder may act with that holder's authority, so the stage reaches them too.
  const delegates = eligible.length > 0 ? await deps.delegations.activeDelegatesOf(db, eligible, doc.docTypeId) : [];
  for (const d of delegates) {
    if (excluded(d.delegateId) || holders.some((h) => h.id === d.delegateId)) continue;
    holders.push({ id: d.delegateId, delegatorId: d.delegatorId });
  }
  // The one dead end the product must not accept: the stage resolves to the creator and to nobody else.
  const onlyCreatorHolds = holders.length === 0 && named.length > 0 && named.every((id) => id === doc.creatorId);
  return { holders, onlyCreatorHolds, namedElsewhere: eligible };
}

/** The ids only, for the callers that just need to know whether anyone is there. */
export async function resolveStageHolderIds(
  db: pg.Pool | pg.PoolClient,
  deps: StageHolderDeps,
  doc: DocumentRow,
  step: { id?: string | null; roleCode: string; resolver: string },
  ctx: StepContext,
): Promise<string[]> {
  return (await resolveStageHolders(db, deps, doc, step, ctx)).holders.map((h) => h.id);
}

/** Nothing here reads a principal; the signature keeps the type available for callers that pass one. */
export type { Principal };
