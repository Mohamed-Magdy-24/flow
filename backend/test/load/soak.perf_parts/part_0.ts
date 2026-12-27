import v8 from 'node:v8';
import vm from 'node:vm';
import { type Harness } from '../../integration/harness.js';
export const envNum = (v: string | undefined, def: number): number => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) && n >= 0 ? n : def;
};
export const SOAK_MINUTES = envNum(process.env.SOAK_MINUTES, 15);
export const WORKERS = Math.max(1, Math.floor(envNum(process.env.SOAK_WORKERS, 4)));
export const SAMPLE_SECONDS = Math.max(1, envNum(process.env.SOAK_SAMPLE_SECONDS, 10));
export const SEED_DOCS = Math.floor(envNum(process.env.SOAK_DOCS, 20_000));
export const P95_CAP = process.env.SOAK_MAX_P95_MS === undefined ? undefined : envNum(process.env.SOAK_MAX_P95_MS, 0);
export const MAX_HEAP_GROWTH_MB_PER_MIN = envNum(process.env.SOAK_MAX_HEAP_GROWTH_MB_PER_MIN, 1);
export const MAX_RSS_GROWTH_MB_PER_MIN = envNum(process.env.SOAK_MAX_RSS_GROWTH_MB_PER_MIN, 2);
export const MAX_RETAINED_MB = envNum(process.env.SOAK_MAX_RETAINED_MB, 20);
export const LEAK_MB = envNum(process.env.SOAK_LEAK_MB, 0);
export const QUIESCE_ROUNDS = 3;
export const QUIESCE_SETTLE_MS = 500;
export const MAX_POOL_WAITING_FRACTION = envNum(process.env.SOAK_MAX_POOL_WAITING_FRACTION, 0.05);
export const WARMUP_SECONDS = envNum(process.env.SOAK_WARMUP_SECONDS, 60);
export const P95_BUDGETS: ReadonlyArray<{ match: RegExp; p95Ms: number }> = [
  { match: /^GET \/notifications/, p95Ms: 500 },
  { match: /^GET \/documents/, p95Ms: 750 },
  { match: /^GET \/inbox/, p95Ms: 750 },
  { match: /^GET \/dashboards\//, p95Ms: 1000 },
];

export const P95_DEFAULT_MS = 1000;

export const p95BudgetFor = (label: string): number => {
  const base = P95_BUDGETS.find((b) => b.match.test(label))?.p95Ms ?? P95_DEFAULT_MS;
  return P95_CAP === undefined ? base : Math.min(base, P95_CAP);
};

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export interface OpStats {
  label: string;
  /** 0 = reads (no unexpected status tolerated), 0.01 = writes. */
  maxErrorRate: number;
  ms: number[];
  unexpected: number;
  total: number;
}

export interface Sample {
  /** Minutes since the first sample. */
  tMin: number;
  heapMB: number;
  rssMB: number;
  poolTotal: number;
  poolIdle: number;
  poolWaiting: number;
}

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export const ops = new Map<string, OpStats>();

export const samples: Sample[] = [];

export const reportRows: string[] = [];

export const sloRows: string[] = [];

export const violations: string[] = [];

export const seededDocIds: { value: string[] } = { value: [] };

export const runStartedAt: { value: number } = { value: 0 };

export const runEndedAt: { value: number } = { value: 0 };

export const heapSlope: { value: number } = { value: 0 };

export const rssSlope: { value: number } = { value: 0 };

export const heapGrowthMB: { value: number } = { value: 0 };

export const rssGrowthMB: { value: number } = { value: 0 };

export const waitingFraction: { value: number } = { value: 0 };

export const elapsedMin: { value: number } = { value: 0 };

export const steadySampleCount: { value: number } = { value: 0 };

export const heapBaselineMB: { value: number } = { value: 0 };

export const heapAfterQuiesceMB: { value: number } = { value: 0 };

export const peakHeapMB: { value: number } = { value: 0 };

export const retainedMB: { value: number } = { value: 0 };

export const gcForced: { value: boolean } = { value: false };

export const retained: unknown[] = [];

export function makeRetainedHeap(mb: number): unknown[] {
  const rowBytes = 256;
  const rows = Math.ceil((mb * 1_048_576) / rowBytes);
  return Array.from({ length: rows }, (_, i) => ({ i, text: `retained-${i}`.padEnd(rowBytes, 'x') }));
}

export function record(label: string, maxErrorRate: number, ms: number, ok: boolean): void {
  let s = ops.get(label);
  if (s === undefined) {
    s = { label, maxErrorRate, ms: [], unexpected: 0, total: 0 };
    ops.set(label, s);
  }
  s.ms.push(ms);
  s.total++;
  if (!ok) s.unexpected++;
}

export const pct = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;

export function gcFn(): (() => void) | null {
  const direct = (globalThis as { gc?: () => void }).gc;
  if (typeof direct === 'function') return direct;
  try {
    v8.setFlagsFromString('--expose-gc');
    const late = vm.runInNewContext('gc') as unknown;
    if (typeof late === 'function') return late as () => void;
  } catch {
    /* fall through: the gate reports the missing collector */
  }
  return null;
}

export async function quiesce(): Promise<{ heapMB: number; rssMB: number; gcForced: boolean }> {
  const gc = gcFn();
  for (let i = 0; i < QUIESCE_ROUNDS; i++) {
    gc?.();
    await sleep(QUIESCE_SETTLE_MS);
  }
  const m = process.memoryUsage();
  return { heapMB: m.heapUsed / 1_048_576, rssMB: m.rss / 1_048_576, gcForced: gc !== null };
}

export function slopePerMin(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

export async function seedSoak(): Promise<void> {
  const p = h.value.pool;
  const t0 = Date.now();
  const emp = (await p.query("SELECT id FROM users WHERE email = 'employee@flow.test'")).rows[0] as { id: string };
  const inserted = await p.query(
    `INSERT INTO documents (doc_type_id, workflow_id, number, site_id, department_id, creator_id, status, current_step, amount, currency, summary, payload, submitted_at, created_at, updated_at)
     SELECT dt.id, dt.workflow_id, 'SK-' || g, d.site_id, d.id, $2::uuid,
            (ARRAY['IN_REVIEW','IN_REVIEW','APPROVED','APPROVED','RETURNED','CANCELLED','DRAFT'])[1 + g % 7],
            CASE WHEN g % 7 < 2 THEN 1 END, (g % 5000) + 0.5, 'EGP', 'Soak document number ' || g || ' for supplier ' || (g % 977),
            '{}'::jsonb, now() - (g || ' minutes')::interval, now() - (g || ' minutes')::interval, now() - ((g / 2) || ' minutes')::interval
     FROM generate_series(1, $1::int) g
     CROSS JOIN LATERAL (SELECT id, workflow_id FROM document_types WHERE enabled ORDER BY code LIMIT 1) dt
     CROSS JOIN LATERAL (SELECT id, site_id FROM departments ORDER BY id LIMIT 1) d
     RETURNING id`,
    [SEED_DOCS, emp.id],
  );
  seededDocIds.value = (inserted.rows as Array<{ id: string }>).map((r) => r.id).slice(0, 500);
  await p.query(
    `INSERT INTO step_instances (document_id, step_no, revision, assigned_at)
     SELECT id, 1, 1, updated_at FROM documents WHERE status = 'IN_REVIEW' AND number LIKE 'SK-%'`,
  );
  await p.query(
    `INSERT INTO notifications (user_id, document_id, event, payload)
     SELECT creator_id, id, 'document.approved', '{}'::jsonb FROM documents WHERE number LIKE 'SK-%' AND status = 'APPROVED'`,
  );
  await p.query('ANALYZE');
  reportRows.push(`seeded ${SEED_DOCS} documents in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

export async function createDraft(): Promise<{ id: string; version: number }> {
  const r = await h.value.call('POST', '/documents', {
    token: tokens.employee,
    body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'soak voucher', amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'soak' } },
  });
  if (r.status !== 201) throw new Error(`soak create failed: ${r.status}`);
  return r.body as { id: string; version: number };
}

export async function submit(id: string, version: number): Promise<void> {
  const r = await h.value.call('POST', `/documents/${id}/submit`, { token: tokens.employee, body: { version } });
  if (r.status !== 204) throw new Error(`soak submit failed: ${r.status}`);
}
