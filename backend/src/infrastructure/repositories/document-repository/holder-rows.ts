import { DocumentStatus } from '../../../domain/document-state.js';
import type { Db } from '../../db/pool.js';
import { canActOnBehalf, canRelay, resolveScopeSiteIds, stepAuthorityDecision, siteScope, type Principal, type StepContext } from '../../../domain/authorization.js';
import { UserRepository } from '../user-repository.js';
import { containsPattern } from '../../db/like.js';
import { DocumentRepository } from './document-repository.js';

export const __DocumentRepository_holderRows: DocumentRepository['holderRows'] = async function(this: DocumentRepository, db: Db, p: Principal, opts: { activeSiteId?: string | undefined; typeCode?: string | undefined; q?: string | undefined }) {
    const allowIds = (principal: Principal) => {
      const stepIds: string[] = [];
      const personStepIds: string[] = [];
      const typeIds: string[] = [];
      const paperIds: string[] = [];
      for (const r of principal.rules) {
        if (r.effect !== 'allow' || (r.action !== 'documents.approve' && r.action !== '*')) continue;
        if (r.resource.kind === 'step' && r.resource.stepId) {
          stepIds.push(r.resource.stepId);
          if (r.subject.kind === 'person') personStepIds.push(r.resource.stepId);
        } else if (r.resource.kind === 'documentType' && r.resource.documentTypeId) typeIds.push(r.resource.documentTypeId);
        else if (r.resource.kind === 'paper' && r.resource.paperId) paperIds.push(r.resource.paperId);
      }
      return { stepIds, personStepIds, typeIds, paperIds };
    };
    const mine = allowIds(p);
    // The typed scope already names every factory a reach allow opens and
    // excludes every factory a deny closes; resolve allExcept to concrete ids.
    const resolved = await resolveScopeSiteIds(db, siteScope(p));
    const allSites = resolved === null;
    const siteIds = resolved ?? [];
    const relayPossible = p.rules.some((r) => r.effect === 'allow' && (r.action === 'documents.relay' || r.action === '*'));

    const delegationRows = (await db.query(
      'SELECT delegator_id, doc_type_ids, document_id FROM delegations WHERE delegate_id = $1 AND accepted_at IS NOT NULL AND declined_at IS NULL AND starts_at <= now() AND ends_at > now()',
      [p.id],
    )).rows as { delegator_id: string; doc_type_ids: string[] | null; document_id: string | null }[];
    const users = new UserRepository();
    const delegators = new Map<string, Principal>();
    await Promise.all(delegationRows.map(async ({ delegator_id }) => {
      const principal = await users.loadPrincipal(db, delegator_id);
      if (principal) delegators.set(delegator_id, principal);
    }));
    const delegatorAllow = [...delegators.values()].map(allowIds);
    const delegatorRoles = [...new Set([...delegators.values()].flatMap((d) => d.roles))];
    const delegatorIds = [...delegators.keys()];

    const params: unknown[] = [];
    const bind = (v: unknown) => { params.push(v); return `$${params.length}`; };
    const me = bind(p.id);
    const roles = bind([...p.roles]);
    const stepIds = bind(mine.stepIds);
    const personStepIds = bind(mine.personStepIds);
    const typeIds = bind(mine.typeIds);
    const paperIds = bind(mine.paperIds);
    const sites = bind(siteIds);
    const all = bind(allSites);
    // PostgreSQL rejects bind parameters the query text never references, so the delegation
    // arrays are only bound when a delegation branch will actually be emitted.
    const hasDelegation = delegatorIds.length > 0;
    const dRoles = hasDelegation ? bind(delegatorRoles) : '';
    const dStepIds = hasDelegation ? bind(delegatorAllow.flatMap((a) => a.stepIds)) : '';
    const dTypeIds = hasDelegation ? bind(delegatorAllow.flatMap((a) => a.typeIds)) : '';
    const dPaperIds = hasDelegation ? bind(delegatorAllow.flatMap((a) => a.paperIds)) : '';
    const dIds = hasDelegation ? bind(delegatorIds) : '';
    const priorIds = bind([p.id, ...delegatorIds]);
    const extra: string[] = [];
    if (opts.activeSiteId) extra.push(`d.site_id = ${bind(opts.activeSiteId)}`);
    if (opts.typeCode) extra.push(`t.code = ${bind(opts.typeCode)}`);
    if (opts.q) {
      const pattern = bind(containsPattern(opts.q));
      extra.push(`(d.number ILIKE ${pattern} OR d.summary ILIKE ${pattern})`);
    }
    const delegationCandidate = hasDelegation
      ? `OR ws.role_code = ANY(${dRoles}::text[]) OR ws.id = ANY(${dStepIds}::uuid[])
         OR d.doc_type_id = ANY(${dTypeIds}::uuid[]) OR d.id = ANY(${dPaperIds}::uuid[])
         OR open_si.assignee_id = ANY(${dIds}::uuid[]) OR dep.manager_user_id = ANY(${dIds}::uuid[])`
      : '';
    const candidates = await db.query(
      `SELECT d.id, d.doc_type_id, d.site_id, d.department_id, d.creator_id, d.status, d.current_step,
              d.amount, ws.id AS step_id, ws.role_code, ws.assignee_user_id, ws.resolver, dep.manager_user_id,
              open_si.assignee_id,
              COALESCE((SELECT array_agg(DISTINCT si.assignee_id) FROM step_instances si
                         WHERE si.document_id = d.id AND si.revision = d.revision
                           AND si.decision = 'approved' AND si.assignee_id = ANY(${priorIds}::uuid[])), '{}') AS prior_approver_ids,
              EXISTS (SELECT 1 FROM step_approvals sa
                      WHERE sa.document_id = d.id AND sa.revision = d.revision AND sa.step_no = d.current_step
                        AND (sa.approver_id = ANY(${priorIds}::uuid[]) OR sa.authority_id = ANY(${priorIds}::uuid[]))) AS quorum_voted
         FROM documents d
         JOIN document_types t ON t.id = d.doc_type_id
         LEFT JOIN workflow_steps ws ON ws.workflow_id = d.workflow_id AND ws.step_no = d.current_step
         LEFT JOIN departments dep ON dep.id = d.department_id
         LEFT JOIN step_instances open_si
           ON open_si.document_id = d.id AND open_si.revision = d.revision
          AND open_si.step_no = d.current_step AND open_si.decided_at IS NULL
        WHERE d.creator_id <> ${me}
          ${extra.length ? `AND ${extra.join(' AND ')}` : ''}
          AND (
            (d.status = 'IN_REVIEW' AND ws.id IS NOT NULL
             AND (ws.role_code = ANY(${roles}::text[]) OR ws.assignee_user_id = ${me} OR open_si.assignee_id = ${me}
                  OR dep.manager_user_id = ${me} OR ws.id = ANY(${stepIds}::uuid[])
                  OR d.doc_type_id = ANY(${typeIds}::uuid[]) OR d.id = ANY(${paperIds}::uuid[])
                  ${delegationCandidate})
             AND (${all}::boolean OR d.site_id = ANY(${sites}::uuid[])
                  OR ws.id = ANY(${personStepIds}::uuid[]) OR ws.assignee_user_id = ${me} OR d.id = ANY(${paperIds}::uuid[])
                  OR open_si.assignee_id = ${me} OR dep.manager_user_id = ${me}
                  ${hasDelegation ? `OR ws.role_code = ANY(${dRoles}::text[]) OR ws.id = ANY(${dStepIds}::uuid[])
                  OR d.doc_type_id = ANY(${dTypeIds}::uuid[]) OR d.id = ANY(${dPaperIds}::uuid[])
                  OR dep.manager_user_id = ANY(${dIds}::uuid[]) OR open_si.assignee_id = ANY(${dIds}::uuid[])` : ''}))
            OR (d.status = 'RETURNED_TO_ADMIN' AND ${bind(relayPossible)}::boolean
                AND (${all}::boolean OR d.site_id = ANY(${sites}::uuid[])))
          )
        ORDER BY d.updated_at ASC, d.id`,
      params,
    );

    const held: { id: string; onBehalf: boolean }[] = [];
    for (const row of candidates.rows) {
      if (row.status === DocumentStatus.ReturnedToAdmin) {
        if (canRelay(p, row.site_id)) held.push({ id: row.id, onBehalf: false });
        continue;
      }
      const step = { id: row.step_id as string, roleCode: row.role_code as string | null, assigneeUserId: (row.assignee_user_id as string | null) ?? null, resolver: row.resolver as string };
      const ctx: StepContext = {
        creatorId: row.creator_id,
        siteId: row.site_id,
        departmentManagerId: row.manager_user_id ?? null,
        priorApproverIds: row.prior_approver_ids ?? [],
        assigneeId: row.assignee_id ?? null,
        paper: {
          id: row.id,
          documentTypeId: row.doc_type_id,
          departmentId: row.department_id ?? null,
          status: row.status,
          amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
          stepNo: row.current_step ?? null,
        },
      };
      const direct = stepAuthorityDecision(p, step, ctx).allowed;
      // A quorum vote already cast (#15) leaves nothing for this seat to decide.
      if (row.quorum_voted) continue;
      const eligible = delegationRows
        .filter((d) => (d.doc_type_ids === null || d.doc_type_ids.includes(row.doc_type_id))
          && (d.document_id === null || d.document_id === row.id))
        .map((d) => delegators.get(d.delegator_id))
        .filter((d): d is Principal => d !== undefined);
      const onBehalf = eligible.length > 0 && canActOnBehalf(p, eligible, step, ctx) !== null;
      if (direct || onBehalf) held.push({ id: row.id, onBehalf });
    }
    return held;
  };
