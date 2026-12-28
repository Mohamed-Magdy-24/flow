import { DocumentStatus } from '../domain/document-state.js';
import type pg from 'pg';
import { canActOnBehalf, stepAuthorityDecision, creatorWouldHoldStep, type Principal, type StageAuthorityStep, type StepContext } from '../domain/authorization.js';
import type { DocumentRow } from '../infrastructure/repositories/document-repository.js';
import type { UserRepository } from '../infrastructure/repositories/user-repository.js';
import type { DelegationRepository } from '../infrastructure/repositories/delegation-repository.js';
import type { Condition } from '../domain/rules/condition.js';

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

/**
 * A rule that refused every candidate for a stage, named the way the rules screen names it. The
 * refusal has to say which rule turned the paper away, or the person is told to set a manager who
 * is already set and the paper stays where it is.
 */
export interface BlockingRule {
  readonly name: string;
  /** True when the rule compares the paper's amount, so the refusal may quote the figure. */
  readonly amountCondition: boolean;
}

export interface StageHolderDeps {
  readonly users: UserRepository;
  readonly delegations: DelegationRepository;
}

/** The role a stage's rules name, and the people granted it by name. Empty role means the step's own. */
export async function stageGrant(
  db: pg.Pool | pg.PoolClient,
  stepId: string | null | undefined,
): Promise<{ roleCode: string | null; roleCodes: string[]; personIds: string[] }> {
  if (!stepId) return { roleCode: null, roleCodes: [], personIds: [] };
  const r = await db.query(
    `SELECT subject_kind, subject_role_code, subject_user_id FROM access_rules
      WHERE resource_step_id = $1 AND action = 'documents.approve' AND effect = 'allow'
        AND subject_kind IN ('role', 'person') AND (expires_at IS NULL OR expires_at > now())`,
    [stepId],
  );
  const roles = r.rows.filter((x) => x.subject_kind === 'role').map((x) => x.subject_role_code as string);
  const personIds = r.rows.filter((x) => x.subject_kind === 'person').map((x) => x.subject_user_id as string);
  return { roleCode: roles[0] ?? null, roleCodes: roles, personIds };
}

/**
 * Everyone who could act on this stage now, and whether the only person the stage resolves to is the
 * paper's own creator - the one case the product must refuse rather than accept and strand.
 */
export async function resolveStageHolders(
  db: pg.Pool | pg.PoolClient,
  deps: StageHolderDeps,
  doc: DocumentRow,
  step: StageAuthorityStep,
  ctx: StepContext,
): Promise<{
  holders: StageHolder[];
  onlyCreatorHolds: boolean;
  /** Accounts other than the paper's creator that the stage resolves to, whether or not they may act. */
  candidateCount: number;
  blockingRules: BlockingRule[];
}> {
  const grant = await stageGrant(db, step.id);
  const roles = [...new Set([step.roleCode, ...grant.roleCodes].filter((r): r is string => r !== null))];
  // A stage given to one named employee resolves to that employee, whatever any
  // rule also says: the canvas put a person on the node, and that is the holder.
  const usual = step.assigneeUserId
    ? [step.assigneeUserId]
    : step.resolver === 'creator_department_manager'
      ? (ctx.departmentManagerId ? [ctx.departmentManagerId] : [])
      : (await Promise.all(roles.map((role) => deps.users.listByRoleAtSite(db, role, doc.siteId)))).flat();
  // SQL only finds candidates. Rules, conditions, and segregation are decided by the same
  // predicate as the approval endpoint. Never count a grant simply because a row exists.
  const ids = [...new Set(step.assigneeUserId ? [...usual, ...(ctx.assigneeId ? [ctx.assigneeId] : [])] : [...usual, ...grant.personIds, ...(ctx.assigneeId ? [ctx.assigneeId] : [])])];
  const cache = new Map<string, Principal | null>();
  const load = async (id: string) => {
    if (!cache.has(id)) cache.set(id, await deps.users.loadPrincipal(db, id));
    return cache.get(id) ?? null;
  };
  const direct: Principal[] = [];
  const blockingRules: BlockingRule[] = [];
  for (const id of ids) {
    const account = await load(id);
    if (!account) continue;
    const decision = stepAuthorityDecision(account, step, ctx);
    if (decision.allowed) {
      direct.push(account);
      continue;
    }
    // A generated rule is the product's own scaffolding, not something a person wrote or can fix,
    // so it is never quoted back as the rule that turned the paper away.
    const rule = decision.deniedBy;
    if (rule && rule.origin !== 'generated') {
      blockingRules.push({ name: rule.note?.trim() || rule.code, amountCondition: readsAmount(rule.condition) });
    }
  }
  const holders: StageHolder[] = direct.map(({ id }) => ({ id }));
  const byId = new Map(direct.map((p) => [p.id, p]));
  for (const { delegatorId, delegateId } of await deps.delegations.activeDelegatesOf(db, [...byId.keys()], doc.docTypeId, doc.id)) {
    if (holders.some((h) => h.id === delegateId)) continue;
    const delegate = await load(delegateId);
    if (delegate && canActOnBehalf(delegate, [byId.get(delegatorId)!], step, ctx)) holders.push({ id: delegateId, delegatorId });
  }
  // A quorum seat that already voted (#15) is not waiting on anyone: the paper
  // waits on the seats that have not. Only the open stage has votes to read.
  let openHolders = holders;
  if (step.stepNo !== undefined && doc.currentStep === step.stepNo && doc.status === DocumentStatus.InReview) {
    const voted = await db.query(
      'SELECT approver_id, authority_id FROM step_approvals WHERE document_id = $1 AND revision = $2 AND step_no = $3',
      [doc.id, doc.revision, step.stepNo],
    );
    if ((voted.rowCount ?? 0) > 0) {
      const seats = new Set(voted.rows.flatMap((r) => [r.approver_id as string, r.authority_id as string]));
      openHolders = holders.filter((h) => !seats.has(h.id) && !(h.delegatorId && seats.has(h.delegatorId)));
    }
  }
  const creator = ids.includes(doc.creatorId) ? await load(doc.creatorId) : null;
  const onlyCreatorHolds = holders.length === 0 && creator !== null
    && creatorWouldHoldStep(creator, step, ctx);
  // The creator can never approve their own paper, so they are not a holder a message can count:
  // a stage whose only candidate is the creator is answered by onlyCreatorHolds below.
  const candidateCount = ids.filter((id) => id !== doc.creatorId).length;
  const sod=await db.query("select 1 from sod_rules where enabled and action='approve' limit 1");
  const effHolders=sod.rowCount?openHolders.filter((h)=>h.id!==doc.creatorId):openHolders;
  if(effHolders.length===0){await db.query('insert into vacant_role_escalations(site_id,role,fallback_role) select $1,$2,$3 where not exists(select 1 from vacant_role_escalations where role=$2 and site_id is not distinct from $1 and resolved_at is null)',[doc.siteId,step.roleCode??'stage','administrator']);}
  else{await db.query('update vacant_role_escalations set resolved_at=now() where role=$1 and site_id is not distinct from $2 and resolved_at is null',[step.roleCode??'stage',doc.siteId]);}
  return { holders: effHolders, onlyCreatorHolds, candidateCount, blockingRules };
}

/** Whether a rule's condition reads the paper's amount, so a refusal only quotes a figure it is about. */
function readsAmount(condition: Condition | null): boolean {
  if (!condition) return false;
  if ('all' in condition) return condition.all.some(readsAmount);
  if ('any' in condition) return condition.any.some(readsAmount);
  return condition.fact === 'paper.amount';
}

/** The ids only, for the callers that just need to know whether anyone is there. */
export async function resolveStageHolderIds(
  db: pg.Pool | pg.PoolClient,
  deps: StageHolderDeps,
  doc: DocumentRow,
  step: StageAuthorityStep,
  ctx: StepContext,
): Promise<string[]> {
  return (await resolveStageHolders(db, deps, doc, step, ctx)).holders.map((h) => h.id);
}
