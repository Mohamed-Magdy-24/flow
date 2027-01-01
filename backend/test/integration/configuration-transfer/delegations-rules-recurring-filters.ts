import { describe, expect, it } from 'vitest';
import { exportConfiguration, importFile, h, tokens, count } from './setup.js';
import type { ConfigFile, ImportReport } from './setup.js';

const FUTURE = '2999-01-01T00:00:00.000Z';
const FUTURE_END = '2999-02-01T00:00:00.000Z';
const userId = async (email: string): Promise<string> =>
  (await h.value.pool.query('SELECT id FROM users WHERE lower(email) = $1', [email])).rows[0].id as string;

describe('configuration delegations, rules, recurring papers and saved filters (#59)', () => {
  it('carries all four by natural keys, widening only through a checker', async () => {
    const employee = await userId('employee@flow.test');
    const deptManager = await userId('deptmanager@flow.test');
    const cfo = await userId('cfo@flow.test');
    const bnf = (await h.value.pool.query("SELECT id FROM sites WHERE code = 'BNF'")).rows[0].id as string;
    const cdv = (await h.value.pool.query("SELECT id FROM document_types WHERE code = 'CDV'")).rows[0].id as string;
    // One of each already here, plus the shapes that must stay behind: an
    // ended delegation, an escalation transfer scoped to one paper, a
    // manual rule about one named paper and a generated rule.
    await h.value.pool.query(
      // Accepted, because only an accepted delegation is in force and only in-force ones are carried.
      `INSERT INTO delegations (delegator_id, delegate_id, starts_at, ends_at, doc_type_ids, created_by, origin, accepted_at)
       VALUES ($1, $2, $3, $4, ARRAY[$5]::uuid[], $6, 'manual', now()),
              ($1, $2, '2000-01-01', '2000-02-01', NULL, $6, 'manual', now())`,
      [deptManager, employee, FUTURE, FUTURE_END, cdv, cfo],
    );
    await h.value.pool.query(
      `INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, resource_site_id,
                                 condition, effect, hard_deny, priority, origin, note, created_by)
       VALUES ('manual:reports.dashboards:person:cfg59held', 'person', $1, 'reports.dashboards', 'factory', $2,
               $3, 'allow', false, 0, 'manual', 'held rule', $4)`,
      [employee, bnf, JSON.stringify({ fact: 'paper.factory', op: 'eq', value: bnf }), cfo],
    );
    await h.value.pool.query(
      `INSERT INTO recurring_papers (owner_id, doc_type_id, site_id, summary, amount, currency, payload, cadence, active, next_run_at)
       VALUES ($1, $2, $3, 'Monthly rent CFG59', '1250.50', 'EGP', '{"note":"rent"}', 'monthly', true, $4)`,
      [employee, cdv, bnf, FUTURE],
    );
    const filter = await h.value.pool.query(
      `INSERT INTO saved_filters (user_id, name, params) VALUES ($1, 'Mine CFG59', $2) RETURNING id`,
      [employee, JSON.stringify({ status: 'APPROVED', creatorId: deptManager, siteId: bnf })],
    );
    await h.value.pool.query(
      `INSERT INTO saved_filter_shares (saved_filter_id, subject_kind, subject_role, shared_by_user_id)
       VALUES ($1, 'role', 'accountant', $2)`,
      [filter.rows[0].id, employee],
    );

    const file = await exportConfiguration();
    expect(file.delegations).toContainEqual({
      delegatorEmail: 'deptmanager@flow.test', delegateEmail: 'employee@flow.test',
      startsAt: FUTURE, endsAt: FUTURE_END, typeCodes: ['CDV'],
    });
    expect((file.delegations ?? []).some((d) => d.endsAt.startsWith('2000'))).toBe(false);
    const heldRule = (file.accessRules ?? []).find((r) => r.code === 'manual:reports.dashboards:person:cfg59held');
    expect(heldRule?.subject).toMatchObject({ kind: 'person', email: 'employee@flow.test' });
    expect(heldRule?.resource).toMatchObject({ kind: 'factory', siteCode: 'BNF' });
    // The condition's factory id travelled as its code.
    expect(heldRule?.condition).toEqual({ fact: 'paper.factory', op: 'eq', value: 'BNF' });
    expect((file.accessRules ?? []).every((r) => r.code.startsWith('manual:'))).toBe(true);
    expect(file.recurringPapers).toContainEqual(expect.objectContaining({
      ownerEmail: 'employee@flow.test', typeCode: 'CDV', siteCode: 'BNF',
      summary: 'Monthly rent CFG59', amount: '1250.50', cadence: 'monthly', active: true,
    }));
    expect(file.savedFilters).toContainEqual({
      ownerEmail: 'employee@flow.test', name: 'Mine CFG59',
      params: { status: 'APPROVED', creatorEmail: 'deptmanager@flow.test', siteCode: 'BNF' },
      shares: [{ subjectKind: 'role', email: null, roleCode: 'accountant', siteCode: null }],
    });
    const sections = JSON.stringify([file.delegations, file.accessRules, file.recurringPapers, file.savedFilters]);
    expect(sections).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);

    const next: ConfigFile = structuredClone(file);
    next.delegations = [
      ...(next.delegations ?? []),
      // New, same factory: lands. Cross-factory and unknown person: skipped.
      { delegatorEmail: 'factorymanager@flow.test', delegateEmail: 'employee@flow.test', startsAt: FUTURE, endsAt: FUTURE_END, typeCodes: null },
      { delegatorEmail: 'deptmanager@flow.test', delegateEmail: 'employee2@flow.test', startsAt: FUTURE, endsAt: FUTURE_END, typeCodes: null },
      { delegatorEmail: 'ghost@flow.test', delegateEmail: 'employee@flow.test', startsAt: FUTURE, endsAt: FUTURE_END, typeCodes: null },
    ];
    next.accessRules = [
      ...(next.accessRules ?? []),
      {
        code: 'manual:reports.dashboards:role:cfg59new',
        subject: { kind: 'role', email: null, roleCode: 'accountant', department: null, siteCode: null },
        action: 'reports.dashboards',
        resource: { kind: 'factory', siteCode: 'BNF', department: null, typeCode: null, cycleCode: null, stepNo: null, name: null, counterpartSiteCode: null },
        condition: { fact: 'paper.type', op: 'eq', value: 'CDV' },
        effect: 'allow', hardDeny: false, priority: 0, expiresAt: null, note: null,
      },
      {
        code: 'manual:reports.dashboards:person:cfg59ghost',
        subject: { kind: 'person', email: 'ghost@flow.test', roleCode: null, department: null, siteCode: null },
        action: 'reports.dashboards',
        resource: { kind: 'global', siteCode: null, department: null, typeCode: null, cycleCode: null, stepNo: null, name: null, counterpartSiteCode: null },
        condition: null, effect: 'allow', hardDeny: false, priority: 0, expiresAt: null, note: null,
      },
    ];
    next.recurringPapers = [
      ...(next.recurringPapers ?? []),
      { ownerEmail: 'employee@flow.test', typeCode: 'CDV', siteCode: 'BNF', summary: 'Weekly fuel CFG59', amount: null, currency: null, payload: {}, cadence: 'weekly', active: true, nextRunAt: FUTURE },
      { ownerEmail: 'ghost@flow.test', typeCode: 'CDV', siteCode: 'BNF', summary: 'Ghost CFG59', amount: null, currency: null, payload: {}, cadence: 'weekly', active: false, nextRunAt: FUTURE },
    ];
    next.savedFilters = [
      ...(next.savedFilters ?? []),
      { ownerEmail: 'employee@flow.test', name: 'Shared CFG59', params: { handlerEmail: 'deptmanager@flow.test' },
        shares: [{ subjectKind: 'user', email: 'accountant@flow.test', roleCode: null, siteCode: null },
                 { subjectKind: 'site', email: null, roleCode: null, siteCode: 'ZZZ' }] },
      { ownerEmail: 'ghost@flow.test', name: 'Ghost CFG59', params: {}, shares: [] },
    ];

    const preview = await importFile(next, true);
    expect(preview.status).toBe(200);
    expect(preview.body.counts.delegation).toMatchObject({ created: 1, skipped: 2 });
    expect(preview.body.counts.access_rule).toMatchObject({ created: 1, skipped: 1 });
    expect(preview.body.counts.recurring_paper).toMatchObject({ created: 1, skipped: 1 });
    // The filter and its one readable share land; the unreadable share and ghost filter skip.
    expect(preview.body.counts.saved_filter).toMatchObject({ created: 2, skipped: 2 });
    expect(preview.body.warnings.some((w) => w.includes('share no factory'))).toBe(true);
    expect(preview.body.warnings.some((w) => w.includes('landed paused'))).toBe(true);
    // The preview wrote nothing.
    expect(await count("SELECT count(*)::int AS n FROM recurring_papers WHERE summary = 'Weekly fuel CFG59'")).toBe(0);
    expect(await count("SELECT count(*)::int AS n FROM access_rules WHERE code = 'manual:reports.dashboards:role:cfg59new'")).toBe(0);

    // A new delegation and a new allow rule widen people, so the import
    // waits whole for a checker; nothing lands while it waits.
    const raw = await h.value.call('POST', '/configuration/import', {
      token: tokens.cfo!, body: { file: next, dryRun: false },
    }) as unknown as { status: number; body: ImportReport & { privilegeChangeRequestId?: string } };
    expect(raw.status).toBe(202);
    expect(raw.body.status).toBe('pending');
    expect(await count("SELECT count(*)::int AS n FROM saved_filters WHERE name = 'Shared CFG59'")).toBe(0);

    const approved = await h.value.call(
      'POST', `/privilege-changes/${raw.body.privilegeChangeRequestId}/approve`,
      { token: tokens.gm!, body: {} },
    ) as unknown as { status: number; body: { result: { counts: ImportReport['counts'] } } };
    expect(approved.status).toBe(200);
    // The applied counts are the preview counts.
    for (const entity of ['delegation', 'access_rule', 'recurring_paper', 'saved_filter']) {
      expect(approved.body.result.counts[entity]).toMatchObject({
        created: preview.body.counts[entity]!.created, skipped: preview.body.counts[entity]!.skipped,
      });
    }
    expect(await count(
      `SELECT count(*)::int AS n FROM delegations d
        JOIN users a ON a.id = d.delegator_id JOIN users b ON b.id = d.delegate_id
        WHERE lower(a.email) = 'factorymanager@flow.test' AND lower(b.email) = 'employee@flow.test'
          AND d.origin = 'manual' AND d.document_id IS NULL`,
    )).toBe(1);
    const landedRule = (await h.value.pool.query(
      "SELECT subject_role_code, resource_site_id, condition FROM access_rules WHERE code = 'manual:reports.dashboards:role:cfg59new'",
    )).rows[0];
    expect(landedRule.subject_role_code).toBe('accountant');
    expect(landedRule.resource_site_id).toBe(bnf);
    // The condition's type code landed as the type's id again.
    expect(landedRule.condition).toEqual({ fact: 'paper.type', op: 'eq', value: cdv });
    // The recurring paper landed paused, whatever the file said.
    expect(await count("SELECT count(*)::int AS n FROM recurring_papers WHERE summary = 'Weekly fuel CFG59' AND NOT active")).toBe(1);
    const landedFilter = (await h.value.pool.query(
      "SELECT id, params FROM saved_filters WHERE name = 'Shared CFG59'",
    )).rows[0];
    expect(landedFilter.params).toEqual({ handlerId: deptManager });
    expect(await count(
      'SELECT count(*)::int AS n FROM saved_filter_shares WHERE saved_filter_id = $1 AND revoked_at IS NULL',
      [landedFilter.id],
    )).toBe(1);
    // The change ledger recorded the new entity kinds (migration 131).
    expect(await count(
      `SELECT count(*)::int AS n FROM config_transfer_changes
        WHERE entity IN ('delegation', 'access_rule', 'recurring_paper', 'saved_filter') AND action = 'created'`,
    )).toBeGreaterThanOrEqual(5);

    // Reading the same file again creates nothing new.
    const again = await importFile(next);
    expect(again.status).toBe(200);
    for (const entity of ['delegation', 'access_rule', 'recurring_paper', 'saved_filter']) {
      expect(again.body.counts[entity]!.created).toBe(0);
    }

    // Additive: a file naming none of the four leaves every one standing.
    const bare: ConfigFile = structuredClone(await exportConfiguration());
    bare.delegations = [];
    bare.accessRules = [];
    bare.recurringPapers = [];
    bare.savedFilters = [];
    const applied = await importFile(bare);
    expect(applied.status).toBe(200);
    expect(await count("SELECT count(*)::int AS n FROM recurring_papers WHERE summary LIKE '%CFG59'")).toBe(2);
    expect(await count("SELECT count(*)::int AS n FROM saved_filters WHERE name LIKE '%CFG59'")).toBe(2);
    expect(await count(
      "SELECT count(*)::int AS n FROM access_rules WHERE code IN ('manual:reports.dashboards:person:cfg59held', 'manual:reports.dashboards:role:cfg59new')",
    )).toBe(2);
  });
});
