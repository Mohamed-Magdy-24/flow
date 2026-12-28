import { afterAll, beforeAll, expect } from 'vitest';
import EmbeddedPostgres from 'embedded-postgres';
import { createServer } from 'node:net';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { loadConfig } from '../../../src/config/env.js';
import { composeServices } from '../../../src/composition.js';
import { createPool } from '../../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../../src/infrastructure/db/migrate.js';
import { seedReference } from '../../../src/infrastructure/db/seed.js';
import { hashPassword } from '../../../src/infrastructure/security/password.js';
import { buildApp } from '../../../src/interfaces/http/app.js';
import { startHarness, testEnv, TEST_PASSWORD, type Harness } from '../harness.js';

export const HERE = path.dirname(fileURLToPath(import.meta.url));

export const MIGRATIONS = path.resolve(HERE, '../../../migrations');

export const REPAIR = path.join(MIGRATIONS, '062_status_list_follows_cycle.sql');

export const TYPE_CODE = 'TSL';

export const STAGE_ROLES = ['dept_manager', 'factory_manager', 'accounts_admin'] as const;

export const LIFECYCLE = ['RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED'];

export const LIST_FOR_THREE_STAGES = ['DRAFT', 'STAGE_1', 'STAGE_2', 'STAGE_3', ...LIFECYCLE];

export interface StatusRow {
  code: string;
  kind: string;
  stepNo: number | null;
  nameEn: string | null;
  nameAr: string | null;
  seq: number;
}

export interface Detail {
  id: string;
  status: string;
  currentStep: number | null;
  statuses: StatusRow[];
  currentStatus: StatusRow | null;
  workflowSteps: { stepNo: number }[];
}

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export const typeId: { value: string } = { value: '' };

export const cycleId: { value: string } = { value: '' };

export const paperId: { value: string } = { value: '' };

export const exported: { value: Record<string, unknown> } = { value: undefined as unknown as Record<string, unknown> };

export const statusesOf = async (pool: Harness['pool'], id: string): Promise<StatusRow[]> =>
  (
    await pool.query(
      'SELECT code, kind, step_no AS "stepNo", name_en AS "nameEn", name_ar AS "nameAr", seq FROM document_type_statuses WHERE doc_type_id = $1 ORDER BY seq',
      [id],
    )
  ).rows as StatusRow[];

export const typeByCode = async (): Promise<{ id: string; code: string; statuses: StatusRow[] }> => {
  const list = await h.value.call('GET', '/admin/document-types', { token: tokens.cfo! });
  expect(list.status).toBe(200);
  return (list.body as { items: { id: string; code: string; statuses: StatusRow[] }[] }).items.find((t) => t.code === TYPE_CODE)!;
};

export const cycleCanvas = (roles: readonly string[]) => {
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

export interface Installation {
  app: FastifyInstance;
  pool: ReturnType<typeof createPool>;
  token: string;
  checkerToken: string;
  stop: () => Promise<void>;
}

export async function startFreshInstallation(): Promise<Installation> {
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
  // The configuration names two department managers by email. A fresh installation that already has
  // those people imports the file without a warning, which is the case this test describes; the
  // status lists, not the manager binding, are what it proves.
  await pool.query(
    `INSERT INTO users (email, full_name, password_hash, job_title)
     VALUES ('deptmanager@flow.test', 'Fresh Dept Manager', $1, 'Department Manager'),
            ('deptmanager2@flow.test', 'Fresh Dept Manager Two', $1, 'Department Manager')`,
    [await hashPassword(TEST_PASSWORD)],
  );
  await pool.query(
    `INSERT INTO user_roles (user_id, role_id)
     SELECT u.id, r.id FROM users u JOIN roles r ON r.code = 'dept_manager'
      WHERE u.email IN ('deptmanager@flow.test', 'deptmanager2@flow.test')`,
  );
  // Maker-checker: an expanding import waits for a second administrator to check it.
  const checker = await pool.query(`INSERT INTO users (email, full_name, password_hash, job_title) VALUES ('fresh.checker@flow.test', 'Fresh Checker', $1, 'Administrator') RETURNING id`, [
    await hashPassword(TEST_PASSWORD),
  ]);
  await pool.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'administrator'`, [checker.rows[0].id]);
  const app = await buildApp(composeServices(pool, loadConfig(testEnv(url))), false);
  await app.ready();
  const login = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'fresh.cfo@flow.test', password: TEST_PASSWORD } });
  expect(login.statusCode).toBe(200);
  const checkerLogin = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'fresh.checker@flow.test', password: TEST_PASSWORD } });
  expect(checkerLogin.statusCode).toBe(200);
  return {
    app,
    pool,
    token: (login.json() as { accessToken: string }).accessToken,
    checkerToken: (checkerLogin.json() as { accessToken: string }).accessToken,
    stop: async () => {
      await app.close();
      await pool.end();
      await pg.stop();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export async function repairStatusLists(pool: Harness['pool']): Promise<void> {
  await pool.query(readFileSync(REPAIR, 'utf8'));
}

beforeAll(async () => {
  h.value = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'accountsadmin', 'cfo', 'gm']) tokens[key] = await h.value.login(key);
  const created = await h.value.call('POST', '/admin/document-types', {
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
  typeId.value = created.body.id as string;
  const cycles = await h.value.call('GET', '/admin/cycles', { token: tokens.cfo! });
  cycleId.value = (cycles.body as { items: { id: string; code: string }[] }).items.find((c) => c.code.startsWith(`${TYPE_CODE}_`))!.id;
  const saved = await h.value.call('PUT', `/admin/cycles/${cycleId.value}`, { token: tokens.cfo!, body: cycleCanvas(STAGE_ROLES) });
  expect(saved.status).toBe(200);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});
