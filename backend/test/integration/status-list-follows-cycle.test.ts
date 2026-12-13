import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import EmbeddedPostgres from 'embedded-postgres';
import { createServer } from 'node:net';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { loadConfig } from '../../src/config/env.js';
import { composeServices } from '../../src/composition.js';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { seedReference } from '../../src/infrastructure/db/seed.js';
import { hashPassword } from '../../src/infrastructure/security/password.js';
import { buildApp } from '../../src/interfaces/http/app.js';
import { startHarness, testEnv, TEST_PASSWORD, type Harness } from './harness.js';

/**
 * A document type's status list is derived from its cycle's stages, so the chips a paper shows and the
 * statuses its type lists are two readings of one list. A cycle rebuilt with more stages used to leave
 * the list behind: the paper showed no chip for the stages it had reached, and the configuration the
 * installation exported was one the app's own importer refused.
 */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = path.resolve(HERE, '../../migrations');
const REPAIR = path.join(MIGRATIONS, '060_status_list_follows_cycle.sql');
const TYPE_CODE = 'TSL';
const STAGE_ROLES = ['dept_manager', 'factory_manager', 'accounts_admin'] as const;
const LIFECYCLE = ['RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED'];
const LIST_FOR_THREE_STAGES = ['DRAFT', 'STAGE_1', 'STAGE_2', 'STAGE_3', ...LIFECYCLE];

interface StatusRow {
  code: string;
  kind: string;
  stepNo: number | null;
  nameEn: string | null;
  nameAr: string | null;
  seq: number;
}

interface Detail {
  id: string;
  status: string;
  currentStep: number | null;
  statuses: StatusRow[];
  currentStatus: StatusRow | null;
  workflowSteps: { stepNo: number }[];
}

let h: Harness;
const tokens: Record<string, string> = {};
let typeId = '';
let cycleId = '';
let paperId = '';
let exported: Record<string, unknown>;

const statusesOf = async (pool: Harness['pool'], id: string): Promise<StatusRow[]> =>
  (
    await pool.query(
      'SELECT code, kind, step_no AS "stepNo", name_en AS "nameEn", name_ar AS "nameAr", seq FROM document_type_statuses WHERE doc_type_id = $1 ORDER BY seq',
      [id],
    )
  ).rows as StatusRow[];

const typeByCode = async (): Promise<{ id: string; code: string; statuses: StatusRow[] }> => {
  const list = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  expect(list.status).toBe(200);
  return (list.body as { items: { id: string; code: string; statuses: StatusRow[] }[] }).items.find((t) => t.code === TYPE_CODE)!;
};

/** A cycle drawn as the canvas editor draws it: a trigger, the approval cards, and the edges between them. */
const cycleCanvas = (roles: readonly string[]) => {
  const nodes = [
    { id: 'trigger', kind: 'trigger', label: 'canvas.triggerLabel', icon: 'send', posX: 40, posY: 120, ownerKind: 'none', config: {} },
    ...roles.map((role, i) => ({
      id: `stage${i + 1}`,
      kind: 'approval',
      label: role,
      icon: 'check',
      posX: 280 + i * 240,
      posY: 120,
      ownerKind: 'role',
      ownerRole: role,
      config: {},
    })),
  ];
  const edges = nodes.slice(0, -1).map((node, i) => ({ from: node.id, to: nodes[i + 1]!.id }));
  return { nodes, edges };
};

/** A second installation on its own database: the schema and the role list, with nothing configured yet. */
interface Installation {
  app: FastifyInstance;
  pool: ReturnType<typeof createPool>;
  token: string;
  stop: () => Promise<void>;
}

async function startFreshInstallation(): Promise<Installation> {
  const dir = mkdtempSync(path.join(tmpdir(), 'flow-fresh-statuses-'));
  const port = await new Promise<number>((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, () => {
      const { port: free } = srv.address() as { port: number };
      srv.close(() => resolve(free));
    });
    srv.on('error', reject);
  });
  const pg = new EmbeddedPostgres({ databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test', port, persistent: false, onLog: () => {}, onError: () => {} });
  await pg.initialise();
  await pg.start();
  const url = `postgres://flow:flow-test@localhost:${port}/postgres`;
  const pool = createPool(url);
  await runMigrations(pool, MIGRATIONS);
  await seedReference(pool);
  // The administrator a fresh installation registers with its one-time setup code, made here directly.
  const made = await pool.query(`INSERT INTO users (email, full_name, password_hash, job_title) VALUES ('fresh.cfo@flow.test', 'Fresh CFO', $1, 'CFO') RETURNING id`, [
    await hashPassword(TEST_PASSWORD),
  ]);
  // The Administrator holds the top approval roles' grants, so the import lands exactly as it left the
  // installation it came from. It is also a CFO, because the cycle the file describes ends with one.
  await pool.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code IN ('administrator', 'cfo')`, [made.rows[0].id]);
  const app = await buildApp(composeServices(pool, loadConfig(testEnv(url))), false);
  await app.ready();
  const login = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'fresh.cfo@flow.test', password: TEST_PASSWORD } });
  expect(login.statusCode).toBe(200);
  return {
    app,
    pool,
    token: (login.json() as { accessToken: string }).accessToken,
    stop: async () => {
      await app.close();
      await pool.end();
      await pg.stop();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Runs the repair migration against an installation whose list is already out of step. */
async function repairStatusLists(pool: Harness['pool']): Promise<void> {
  await pool.query(readFileSync(REPAIR, 'utf8'));
}

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'accountsadmin', 'cfo']) tokens[key] = await h.login(key);
  const created = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code: TYPE_CODE,
      nameEn: 'Spare Part Order',
      nameAr: 'طلب قطعة غيار',
      creatorRoles: ['standard_user'],
      amountRequired: true,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'part', type: 'text', required: true, labelKey: 'custom.part', labelEn: 'Part', labelAr: 'القطعة' }],
      // One stage at first: the cycle grows to three below, the way a CFO edits it on the canvas.
      steps: [{ roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve' }],
    },
  });
  expect(created.status).toBe(201);
  typeId = created.body.id as string;
  const cycles = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
  cycleId = (cycles.body as { items: { id: string; code: string }[] }).items.find((c) => c.code.startsWith(`${TYPE_CODE}_`))!.id;
  const saved = await h.call('PUT', `/admin/cycles/${cycleId}`, { token: tokens.cfo!, body: cycleCanvas(STAGE_ROLES) });
  expect(saved.status).toBe(200);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('a cycle rebuilt with more stages', () => {
  it('gives its type a status for every stage it now has, and none for a stage it does not', async () => {
    const type = await typeByCode();
    expect(type.statuses.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
    expect(type.statuses.map((s) => s.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(type.statuses.filter((s) => s.kind === 'stage').map((s) => s.stepNo)).toEqual([1, 2, 3]);
    expect(type.statuses.some((s) => s.code === 'STAGE_4')).toBe(false);
  });

  it('shows a chip for every stage on the paper the type raises', async () => {
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect((await h.call('PUT', `/access/users/${me.body.id}`, { token: tokens.cfo!, body: { typeCodes: [TYPE_CODE], siteIds: [h.sites.F1] } })).status).toBe(204);
    const draft = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: TYPE_CODE, siteId: h.sites.F1, summary: 'Spare part for the press', amount: '900.00', currency: 'EGP', payload: { part: 'Bearing 6204' } },
    });
    expect(draft.status).toBe(201);
    paperId = draft.body.id as string;
    expect((await h.call('POST', `/documents/${paperId}/submit`, { token: tokens.employee!, body: { version: draft.body.version } })).status).toBe(204);
    for (const approver of ['deptmanager', 'factorymanager']) {
      const version = (await h.call('GET', `/documents/${paperId}`, { token: tokens[approver]! })).body.version as number;
      expect((await h.call('POST', `/documents/${paperId}/approve`, { token: tokens[approver]!, body: { version } })).status).toBe(204);
    }
    const detail = (await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! })).body as Detail;
    // The paper stands at stage three, and every stage of its cycle has a status the paper can point at.
    expect(detail.status).toBe('IN_REVIEW');
    expect(detail.currentStep).toBe(3);
    expect(detail.workflowSteps.map((s) => s.stepNo)).toEqual([1, 2, 3]);
    for (const step of detail.workflowSteps) {
      expect(detail.statuses.find((s) => s.code === `STAGE_${step.stepNo}`)).toMatchObject({ kind: 'stage', stepNo: step.stepNo });
    }
    expect(detail.currentStatus?.code).toBe('STAGE_3');
    expect(detail.statuses.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
  });

  it('exports a file the same installation imports back without a change', async () => {
    const res = await h.call('GET', '/configuration/export', { token: tokens.cfo! });
    expect(res.status).toBe(200);
    exported = res.body as Record<string, unknown>;
    const types = exported.documentTypes as { code: string; statuses: StatusRow[] }[];
    expect(types.find((t) => t.code === TYPE_CODE)!.statuses.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);

    const applied = await h.call('POST', '/configuration/import', { token: tokens.cfo!, body: { file: exported } });
    expect(applied.status).toBe(200);
    expect(applied.body.warnings).toEqual([]);
    expect(applied.body.counts.document_type).toMatchObject({ created: 0, updated: 0 });
    expect((await typeByCode()).statuses.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
  });

  it('imports into a fresh installation and gives it the same status lists', async () => {
    const fresh = await startFreshInstallation();
    try {
      expect((await fresh.pool.query('SELECT count(*)::int AS n FROM document_types')).rows[0].n).toBe(0);
      const applied = await fresh.app.inject({
        method: 'POST',
        url: '/api/v1/configuration/import',
        headers: { authorization: `Bearer ${fresh.token}` },
        payload: { file: exported },
      });
      expect(applied.statusCode, applied.body).toBe(200);
      const report = applied.json() as { warnings: string[]; counts: { document_type: { created: number } } };
      expect(report.warnings, JSON.stringify(report.warnings)).toEqual([]);
      expect(report.counts.document_type.created).toBeGreaterThan(0);
      const imported = (await fresh.pool.query('SELECT id FROM document_types WHERE code = $1', [TYPE_CODE])).rows[0].id as string;
      expect(await statusesOf(fresh.pool, imported)).toEqual(await statusesOf(h.pool, typeId));
      expect((await statusesOf(fresh.pool, imported)).map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
    } finally {
      await fresh.stop();
    }
  });

  it('repairs a list an older installation already left out of step, and leaves a matching one alone', async () => {
    // The state this defect left behind: one stage's worth of statuses on a three-stage cycle.
    await h.pool.query('DELETE FROM document_type_statuses WHERE doc_type_id = $1 AND code IN ($2, $3)', [typeId, 'STAGE_2', 'STAGE_3']);
    await h.pool.query('UPDATE document_type_statuses SET seq = 3 WHERE doc_type_id = $1 AND code = $2', [typeId, 'RETURNED']);
    await h.pool.query('UPDATE document_type_statuses SET name_en = $3 WHERE doc_type_id = $1 AND code = $2', [typeId, 'STAGE_1', 'With the head of department']);
    expect((await statusesOf(h.pool, typeId)).map((s) => s.code)).not.toContain('STAGE_2');

    // A type whose list matches its cycle but whose order the CFO chose: the repair must not touch it.
    const cdv = (await h.pool.query(`SELECT id FROM document_types WHERE code = 'CDV'`)).rows[0].id as string;
    const chosen = await statusesOf(h.pool, cdv);
    await h.pool.query('UPDATE document_type_statuses SET seq = seq + 100 WHERE doc_type_id = $1', [cdv]);
    for (const [index, entry] of [...chosen].reverse().entries()) {
      await h.pool.query('UPDATE document_type_statuses SET seq = $3 WHERE doc_type_id = $1 AND code = $2', [cdv, entry.code, index + 1]);
    }
    const cdvBefore = await statusesOf(h.pool, cdv);

    await repairStatusLists(h.pool);

    const repaired = await statusesOf(h.pool, typeId);
    expect(repaired.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
    expect(repaired.map((s) => s.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // The name the CFO gave the stage survives the repair.
    expect(repaired.find((s) => s.code === 'STAGE_1')?.nameEn).toBe('With the head of department');
    expect(await statusesOf(h.pool, cdv)).toEqual(cdvBefore);

    // Running it again changes nothing: an installation that is already right is left as it is.
    await repairStatusLists(h.pool);
    expect(await statusesOf(h.pool, typeId)).toEqual(repaired);
  });
});
