/**
 * Endurance / soak test. Run with `npm run test:soak`; never part of the normal suite.
 *
 * Sustained load (default 15 minutes, SOAK_MINUTES) over the hot flows — hot reads,
 * document create/list, approvals, attachments — while sampling process memory
 * (heap/RSS), the DB pool and per-operation latency. The final gate test fails the
 * run (non-zero exit) on any of:
 *   - an SLO breach: per-operation p95 latency above the budgets in docs/LOAD_SLO.md
 *     (notifications 500 ms, documents/inbox 750 ms, dashboards 1000 ms, anything
 *     else 1000 ms), or an error rate above tolerance (0% for reads, <= 1% for writes);
 *   - memory degradation: the heap the process still holds after the load stops,
 *     a collection is forced and the runtime settles (the quiesced floor) has
 *     grown by more than SOAK_MAX_RETAINED_MB (default 20 MB) over the quiesced
 *     floor read just before the measured window. Retention is the leak signal;
 *     the MB/min slope is printed beside it as information only, because growth
 *     over a fixed window tracks how much work the run did, not how much it kept
 *     (a run that does four times the operations shows roughly four times the
 *     slope with nothing retained).
 *   - pool pressure: clients waiting for a pool connection in more than
 *     SOAK_MAX_POOL_WAITING_FRACTION (default 5%) of samples.
 *
 * Scale: seeds SOAK_DOCS documents (default 20,000) so the reads are non-trivial;
 * production-like scale is covered by `npm run test:load` (20k users / 200k docs),
 * this test covers endurance. Workers create fresh documents continuously, so the
 * approval and attachment flows never run dry.
 *
 * Duration / environment:
 *   SOAK_MINUTES (default 15; issue #47 documents 15-30) — the canonical soak is
 *     15 minutes; CI runs a 5-minute gate of the same code path (see .github/workflows/ci.yml).
 *   SOAK_WORKERS (default 4) — concurrent worker loops.
 *   SOAK_SAMPLE_SECONDS (default 10) — memory/pool sampling interval.
 *   SOAK_DOCS (default 20000) — seeded documents.
 *   SOAK_MAX_P95_MS — caps every p95 budget (set to 1 to prove the gate fails).
 *   SOAK_MAX_RETAINED_MB (default 20) — how much heap may survive the closing
 *     quiesce above the opening one before the run fails.
 *   SOAK_LEAK_MB — deliberate-breach proof: retains that many megabytes after the
 *     load stops, so the retention gate must fail. Unset in every real run.
 *   SOAK_MAX_POOL_WAITING_FRACTION — gate threshold above.
 *   SOAK_MAX_HEAP_GROWTH_MB_PER_MIN / SOAK_MAX_RSS_GROWTH_MB_PER_MIN — reported
 *     slope ceilings. Informational: they no longer fail a run.
 *   SOAK_WARMUP_SECONDS (default 60) — load run before the measured window, so the
 *     opening quiesced floor is read after JIT / allocator ramp-up, which is not a
 *     leak. Operations from the warm-up are not counted in the latency percentiles.
 *
 * Auth note: the harness issues access tokens with a 900 s TTL by default, which a
 * 15-minute soak would outlive, so this test starts the harness with a 3600 s TTL
 * (JWT_ACCESS_TTL_SECONDS override). Token expiry itself is covered by the auth
 * lifecycle suite, not by this soak. SOAK_MINUTES above 55 is rejected: it would
 * outlive even the extended TTL.
 *
 * Local runs in this sandbox need the embedded-Postgres data directory on
 * disk-backed storage: /tmp is a 512 MB tmpfs and the seed does not fit there.
 * Run with e.g. `TMPDIR=$HOME/tmp-pg npm run test:soak`. CI runners are unaffected
 * (their /tmp is disk-backed). The attachment flow also writes to
 * FLOW_TEST_ATTACHMENTS_DIR (default /tmp/flow-test-attachments); if that
 * directory is owned by another user in your sandbox, point the variable at a
 * writable directory. Baseline results: docs/SOAK_BASELINE.md.
 */
import v8 from 'node:v8';
import vm from 'node:vm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../integration/harness.js';

const envNum = (v: string | undefined, def: number): number => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) && n >= 0 ? n : def;
};

/** Soak duration in minutes. Default 15 (issue #47: 15-30). */
const SOAK_MINUTES = envNum(process.env.SOAK_MINUTES, 15);
/** Concurrent worker loops driving the hot flows. */
const WORKERS = Math.max(1, Math.floor(envNum(process.env.SOAK_WORKERS, 4)));
/** Memory / pool sampling interval, seconds. */
const SAMPLE_SECONDS = Math.max(1, envNum(process.env.SOAK_SAMPLE_SECONDS, 10));
/** Documents seeded before the run so reads are non-trivial. */
const SEED_DOCS = Math.floor(envNum(process.env.SOAK_DOCS, 20_000));
/** When set, caps every per-operation p95 budget (deliberate-breach proof: set to 1). */
const P95_CAP = process.env.SOAK_MAX_P95_MS === undefined ? undefined : envNum(process.env.SOAK_MAX_P95_MS, 0);
/** Reported slope ceilings, MB per minute. Informational: the gate reads retention, not slope. */
const MAX_HEAP_GROWTH_MB_PER_MIN = envNum(process.env.SOAK_MAX_HEAP_GROWTH_MB_PER_MIN, 1);
const MAX_RSS_GROWTH_MB_PER_MIN = envNum(process.env.SOAK_MAX_RSS_GROWTH_MB_PER_MIN, 2);
/** Heap that may survive the closing quiesce above the opening one, MB. */
const MAX_RETAINED_MB = envNum(process.env.SOAK_MAX_RETAINED_MB, 20);
/** Deliberate-breach proof: megabytes retained after the load stops. Unset in real runs. */
const LEAK_MB = envNum(process.env.SOAK_LEAK_MB, 0);
/** Collection rounds in a quiesce, and the settle time after each. */
const QUIESCE_ROUNDS = 3;
const QUIESCE_SETTLE_MS = 500;
/** Max fraction of memory/pool samples with a client waiting for a connection. */
const MAX_POOL_WAITING_FRACTION = envNum(process.env.SOAK_MAX_POOL_WAITING_FRACTION, 0.05);
/** Load run before the measured window, so the opening floor is read after JIT / allocator ramp-up. */
const WARMUP_SECONDS = envNum(process.env.SOAK_WARMUP_SECONDS, 60);

const P95_BUDGETS: ReadonlyArray<{ match: RegExp; p95Ms: number }> = [
  { match: /^GET \/notifications/, p95Ms: 500 },
  { match: /^GET \/documents/, p95Ms: 750 },
  { match: /^GET \/inbox/, p95Ms: 750 },
  { match: /^GET \/dashboards\//, p95Ms: 1000 },
];
const P95_DEFAULT_MS = 1000;

const p95BudgetFor = (label: string): number => {
  const base = P95_BUDGETS.find((b) => b.match.test(label))?.p95Ms ?? P95_DEFAULT_MS;
  return P95_CAP === undefined ? base : Math.min(base, P95_CAP);
};

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

interface OpStats {
  label: string;
  /** 0 = reads (no unexpected status tolerated), 0.01 = writes. */
  maxErrorRate: number;
  ms: number[];
  unexpected: number;
  total: number;
}

interface Sample {
  /** Minutes since the first sample. */
  tMin: number;
  heapMB: number;
  rssMB: number;
  poolTotal: number;
  poolIdle: number;
  poolWaiting: number;
}

let h: Harness;
const tokens: Record<string, string> = {};
const ops = new Map<string, OpStats>();
const samples: Sample[] = [];
const reportRows: string[] = [];
const sloRows: string[] = [];
const violations: string[] = [];
let seededDocIds: string[] = [];
let runStartedAt = 0;
let runEndedAt = 0;
let heapSlope = 0;
let rssSlope = 0;
let heapGrowthMB = 0;
let rssGrowthMB = 0;
let waitingFraction = 0;
let elapsedMin = 0;
let steadySampleCount = 0;
/** Quiesced heap before the measured window, after it, and the peak seen during it. */
let heapBaselineMB = 0;
let heapAfterQuiesceMB = 0;
let peakHeapMB = 0;
let retainedMB = 0;
/** Whether the quiesce could actually force a collection; an unforced read measures nothing. */
let gcForced = false;
/** Held only when SOAK_LEAK_MB asks for a deliberate retention proof. */
const retained: unknown[] = [];

/**
 * Heap objects of roughly `mb` megabytes, held for the rest of the run. A Buffer would not do: its
 * bytes live outside the V8 heap, so it would prove nothing about the number the gate reads.
 */
function makeRetainedHeap(mb: number): unknown[] {
  const rowBytes = 256;
  const rows = Math.ceil((mb * 1_048_576) / rowBytes);
  return Array.from({ length: rows }, (_, i) => ({ i, text: `retained-${i}`.padEnd(rowBytes, 'x') }));
}

function record(label: string, maxErrorRate: number, ms: number, ok: boolean): void {
  let s = ops.get(label);
  if (s === undefined) {
    s = { label, maxErrorRate, ms: [], unexpected: 0, total: 0 };
    ops.set(label, s);
  }
  s.ms.push(ms);
  s.total++;
  if (!ok) s.unexpected++;
}

const pct = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;

/**
 * The collector. `--expose-gc` reaches the forked worker through the soak config; when a runner drops it,
 * the flag is set at runtime and the collector is taken from a fresh context, which is the documented way
 * to expose it after start. If neither works the run fails rather than reporting an unforced read.
 */
function gcFn(): (() => void) | null {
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

/**
 * Stop the workload, force a collection, let the runtime settle, then read the heap. What survives this
 * is what the process retains; the peak during the load is mostly working set, and the slope over the
 * window mostly measures how much work the run got through.
 */
async function quiesce(): Promise<{ heapMB: number; rssMB: number; gcForced: boolean }> {
  const gc = gcFn();
  for (let i = 0; i < QUIESCE_ROUNDS; i++) {
    gc?.();
    await sleep(QUIESCE_SETTLE_MS);
  }
  const m = process.memoryUsage();
  return { heapMB: m.heapUsed / 1_048_576, rssMB: m.rss / 1_048_576, gcForced: gc !== null };
}

/** Least-squares slope of y over x, expressed per minute (x is already in minutes). */
function slopePerMin(xs: number[], ys: number[]): number {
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

async function seedSoak(): Promise<void> {
  const p = h.pool;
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
  seededDocIds = (inserted.rows as Array<{ id: string }>).map((r) => r.id).slice(0, 500);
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

async function createDraft(): Promise<{ id: string; version: number }> {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'soak voucher', amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'soak' } },
  });
  if (r.status !== 201) throw new Error(`soak create failed: ${r.status}`);
  return r.body as { id: string; version: number };
}

async function submit(id: string, version: number): Promise<void> {
  const r = await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee, body: { version } });
  if (r.status !== 204) throw new Error(`soak submit failed: ${r.status}`);
}

async function uploadAttachment(docId: string): Promise<{ status: number; id?: string }> {
  const boundary = '----flowsoakboundary';
  const content = 'soak receipt';
  const body = [`--${boundary}`, 'Content-Disposition: form-data; name="file"; filename="receipt.txt"', 'Content-Type: text/plain', '', content, `--${boundary}--`, ''].join('\r\n');
  const res = await h.app.inject({
    method: 'POST',
    url: `/api/v1/documents/${docId}/attachments`,
    headers: { authorization: `Bearer ${tokens.employee}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: body,
  });
  return { status: res.statusCode, id: res.body ? (JSON.parse(res.body) as { id: string }).id : undefined };
}

/** One step of the worker mix. Returns [label, maxErrorRate, ok]. */
async function step(kind: string, i: number): Promise<[string, number, boolean]> {
  switch (kind) {
    case 'docsMine': {
      const r = await h.call('GET', '/documents', { token: tokens.employee });
      return ['GET /documents (employee, mine)', 0, r.status === 200];
    }
    case 'docsVisible': {
      const r = await h.call('GET', '/documents?scope=visible', { token: tokens.cfo });
      return ['GET /documents scope=visible (cfo)', 0, r.status === 200];
    }
    case 'inbox': {
      const r = await h.call('GET', '/inbox', { token: tokens.cfo });
      return ['GET /inbox (cfo)', 0, r.status === 200];
    }
    case 'dashboard': {
      const r = await h.call('GET', '/dashboards/summary', { token: tokens.cfo });
      return ['GET /dashboards/summary (cfo)', 0, r.status === 200];
    }
    case 'notifications': {
      const r = await h.call('GET', '/notifications', { token: tokens.employee });
      return ['GET /notifications (employee)', 0, r.status === 200];
    }
    case 'detail': {
      const id = seededDocIds[i % seededDocIds.length]!;
      const r = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
      return ['GET /documents/:id (employee)', 0, r.status === 200];
    }
    case 'create': {
      const r = await h.call('POST', '/documents', {
        token: tokens.employee,
        body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'soak voucher', amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'soak' } },
      });
      return ['POST /documents (create)', 0.01, r.status === 201];
    }
    case 'approve': {
      // Full chain: draft -> submit -> first approval step, as three sequential calls.
      try {
        const d = await createDraft();
        await submit(d.id, d.version);
        const cur = await h.call('GET', `/documents/${d.id}`, { token: tokens.deptmanager });
        if (cur.status !== 200) return ['approve chain (create+submit+approve)', 0.01, false];
        const a = await h.call('POST', `/documents/${d.id}/approve`, { token: tokens.deptmanager, body: { version: cur.body.version } });
        return ['approve chain (create+submit+approve)', 0.01, a.status === 204];
      } catch {
        return ['approve chain (create+submit+approve)', 0.01, false];
      }
    }
    case 'attach': {
      // Submit a draft, upload a receipt, list and download it.
      try {
        const d = await createDraft();
        await submit(d.id, d.version);
        const up = await uploadAttachment(d.id);
        if (up.status !== 201 || up.id === undefined) return ['attachment flow (upload+list+download)', 0.01, false];
        const list = await h.call('GET', `/documents/${d.id}/attachments`, { token: tokens.employee });
        if (list.status !== 200) return ['attachment flow (upload+list+download)', 0.01, false];
        const dl = await h.app.inject({ method: 'GET', url: `/api/v1/attachments/${up.id}/download`, headers: { authorization: `Bearer ${tokens.employee}` } });
        return ['attachment flow (upload+list+download)', 0.01, dl.statusCode === 200];
      } catch {
        return ['attachment flow (upload+list+download)', 0.01, false];
      }
    }
    default:
      return ['unknown', 0, false];
  }
}

// Weighted mix: reads dominate; every 12 steps include one create, one approval
// chain and one attachment flow.
const MIX = ['docsMine', 'docsVisible', 'inbox', 'dashboard', 'notifications', 'create', 'approve', 'attach', 'docsMine', 'docsVisible', 'inbox', 'detail'] as const;

async function worker(deadline: number, workerIndex: number): Promise<void> {
  let i = 0;
  while (Date.now() < deadline) {
    const kind = MIX[(i + workerIndex * 3) % MIX.length]!;
    const t0 = performance.now();
    const [label, maxErrorRate, ok] = await step(kind, i);
    record(label, maxErrorRate, performance.now() - t0, ok);
    i++;
  }
}

async function sampler(stop: () => boolean): Promise<void> {
  const t0 = Date.now();
  while (!stop()) {
    const m = process.memoryUsage();
    samples.push({
      tMin: (Date.now() - t0) / 60_000,
      heapMB: m.heapUsed / 1_048_576,
      rssMB: m.rss / 1_048_576,
      poolTotal: h.pool.totalCount,
      poolIdle: h.pool.idleCount,
      poolWaiting: h.pool.waitingCount,
    });
    await sleep(SAMPLE_SECONDS * 1000);
  }
}

describe('soak', () => {
  beforeAll(async () => {
    if (SOAK_MINUTES > 55) throw new Error(`SOAK_MINUTES=${SOAK_MINUTES} would outlive the 3600 s access-token TTL; keep it <= 55`);
    if (SOAK_MINUTES < 1) throw new Error(`SOAK_MINUTES=${SOAK_MINUTES} is too short for a soak; use >= 1`);
    // 3600 s access-token TTL: a 15-30 minute soak must not hit token expiry mid-run.
    h = await startHarness({ JWT_ACCESS_TTL_SECONDS: '3600' });
    for (const key of ['employee', 'cfo', 'deptmanager', 'accountsadmin']) tokens[key] = await h.login(key);
    await seedSoak();
  }, 3_600_000);

  afterAll(async () => {
    await h?.stop();
    console.log('\n' + reportRows.join('\n'));
  });

  it(`sustains load for ${SOAK_MINUTES} minutes over the hot flows`, async () => {
    // 1. Warm-up load: the JIT and the allocator ramp up here, so the opening floor is read after it.
    //    Its operations are not counted: a cold first second is not a latency regression.
    await Promise.all(Array.from({ length: WORKERS }, (_, w) => worker(Date.now() + WARMUP_SECONDS * 1000, w)));
    ops.clear();

    // 2. The opening settled floor: load stopped, collection forced, runtime given time to settle.
    const baseline = await quiesce();
    heapBaselineMB = baseline.heapMB;
    gcForced = baseline.gcForced;

    // 3. The measured window.
    const durationMs = SOAK_MINUTES * 60_000;
    const deadline = Date.now() + durationMs;
    runStartedAt = Date.now();
    let sampling = true;
    const samplingDone = sampler(() => !sampling);
    const workers = Array.from({ length: WORKERS }, (_, w) => worker(deadline, w));
    await Promise.all(workers);
    runEndedAt = Date.now();
    sampling = false;
    await samplingDone;

    // 4. Deliberate retention, when asked for: the proof that the gate can still go red.
    if (LEAK_MB > 0) retained.push(makeRetainedHeap(LEAK_MB));

    // 5. The closing settled floor. This read, against the opening one, is the leak signal.
    const after = await quiesce();
    heapAfterQuiesceMB = after.heapMB;
    retainedMB = heapAfterQuiesceMB - heapBaselineMB;
    peakHeapMB = samples.length > 0 ? Math.max(...samples.map((s) => s.heapMB)) : heapAfterQuiesceMB;

    const totalOps = [...ops.values()].reduce((a, s) => a + s.total, 0);
    const totalErrors = [...ops.values()].reduce((a, s) => a + s.unexpected, 0);
    elapsedMin = (runEndedAt - runStartedAt) / 60_000;
    reportRows.push(`soak ran ${elapsedMin.toFixed(1)} min (target ${SOAK_MINUTES}) with ${WORKERS} workers: ${totalOps} ops, ${totalErrors} unexpected statuses, ${(totalOps / (elapsedMin * 60)).toFixed(1)} ops/s`);
    for (const s of [...ops.values()].sort((a, b) => a.label.localeCompare(b.label))) {
      const sorted = [...s.ms].sort((a, b) => a - b);
      reportRows.push(
        `${s.label.padEnd(44)} n=${String(s.total).padStart(6)} p50=${pct(sorted, 0.5).toFixed(1)}ms p95=${pct(sorted, 0.95).toFixed(1)}ms p99=${pct(sorted, 0.99).toFixed(1)}ms max=${sorted[sorted.length - 1]!.toFixed(1)}ms errors=${s.unexpected}`,
      );
    }
    if (samples.length > 0) {
      const first = samples[0]!;
      const last = samples[samples.length - 1]!;
      // Every sample is post-warm-up: the sampler starts with the measured window.
      const slopeSamples = samples;
      heapSlope = slopePerMin(slopeSamples.map((s) => s.tMin), slopeSamples.map((s) => s.heapMB));
      rssSlope = slopePerMin(slopeSamples.map((s) => s.tMin), slopeSamples.map((s) => s.rssMB));
      // Material growth: mean of the second half of the samples minus the mean of the first half.
      // Reported beside the slope; the gate reads the quiesced floors instead.
      const halfMean = (ys: number[]): number => {
        const half = Math.max(1, Math.floor(ys.length / 2));
        const firstHalf = ys.slice(0, half).reduce((a, b) => a + b, 0) / half;
        const secondHalf = ys.slice(-half).reduce((a, b) => a + b, 0) / half;
        return secondHalf - firstHalf;
      };
      heapGrowthMB = halfMean(slopeSamples.map((s) => s.heapMB));
      rssGrowthMB = halfMean(slopeSamples.map((s) => s.rssMB));
      const waitingSamples = samples.filter((s) => s.poolWaiting > 0).length;
      const maxPoolTotal = Math.max(...samples.map((s) => s.poolTotal));
      reportRows.push(`memory: ${samples.length} samples over ${elapsedMin.toFixed(1)} min — heap during run ${first.heapMB.toFixed(0)} -> ${last.heapMB.toFixed(0)} MB, peak ${peakHeapMB.toFixed(0)} MB; quiesced ${heapBaselineMB.toFixed(0)} -> ${heapAfterQuiesceMB.toFixed(0)} MB (retained ${retainedMB >= 0 ? '+' : ''}${retainedMB.toFixed(1)} MB)`);
      reportRows.push(`memory slope (information, tracks throughput not retention): heap ${heapSlope.toFixed(2)} MB/min, RSS ${rssSlope.toFixed(2)} MB/min; RSS ${first.rssMB.toFixed(0)} -> ${last.rssMB.toFixed(0)} MB; collection forced: ${gcForced ? 'yes' : 'NO'}`);
      reportRows.push(`pool: max total ${maxPoolTotal} (cap 20), waiting>0 in ${waitingSamples}/${samples.length} samples`);
      waitingFraction = waitingSamples / samples.length;
      steadySampleCount = slopeSamples.length;
    }
  }, 3_600_000);

  it('meets the soak SLOs (gate)', () => {
    // Duration: the run must actually have sustained the requested window.
    if (elapsedMin < SOAK_MINUTES * 0.95) {
      violations.push(`soak ran only ${elapsedMin.toFixed(1)} min, target ${SOAK_MINUTES} min`);
    }
    if (ops.size === 0) violations.push('no operations were executed during the soak');
    for (const s of ops.values()) {
      const sorted = [...s.ms].sort((a, b) => a - b);
      const p95 = pct(sorted, 0.95);
      const budget = p95BudgetFor(s.label);
      const okP95 = p95 <= budget;
      const rate = s.total === 0 ? 0 : s.unexpected / s.total;
      const okRate = rate <= s.maxErrorRate;
      sloRows.push(`${s.label.padEnd(44)} p95=${p95.toFixed(1)}ms budget=${budget}ms ${okP95 ? 'OK' : 'BREACH'}  error-rate=${(rate * 100).toFixed(2)}% ceiling=${(s.maxErrorRate * 100).toFixed(0)}% ${okRate ? 'OK' : 'BREACH'}`);
      if (!okP95) violations.push(`${s.label}: p95 ${p95.toFixed(1)}ms exceeds budget ${budget}ms`);
      if (!okRate) violations.push(`${s.label}: error rate ${(rate * 100).toFixed(2)}% exceeds ceiling ${(s.maxErrorRate * 100).toFixed(0)}% (${s.unexpected}/${s.total} unexpected statuses)`);
    }
    if (steadySampleCount >= 2) {
      // The gate reads the settled floors, not the slope. Heap growth over a fixed window tracks how
      // much work the run got through (a faster runner does more operations and allocates more), so a
      // slope breach says "this run was fast", not "this process leaks". What survives a forced
      // collection at both ends of the same window is what was actually retained.
      const retainedOk = retainedMB <= MAX_RETAINED_MB;
      const poolOk = waitingFraction <= MAX_POOL_WAITING_FRACTION;
      sloRows.push(`${'heap retained (quiesced)'.padEnd(44)} ${retainedMB >= 0 ? '+' : ''}${retainedMB.toFixed(1)} MB (settled ${heapBaselineMB.toFixed(0)} -> ${heapAfterQuiesceMB.toFixed(0)} MB, peak ${peakHeapMB.toFixed(0)} MB) ceiling=+${MAX_RETAINED_MB} MB ${retainedOk ? 'OK' : 'BREACH'}`);
      sloRows.push(`${'heap growth slope (information)'.padEnd(44)} ${heapSlope.toFixed(2)} MB/min (half-mean +${heapGrowthMB.toFixed(1)} MB) ceiling=${MAX_HEAP_GROWTH_MB_PER_MIN} MB/min ${heapSlope <= MAX_HEAP_GROWTH_MB_PER_MIN ? 'OK' : 'over (not a breach)'}`);
      sloRows.push(`${'RSS growth slope (information)'.padEnd(44)} ${rssSlope.toFixed(2)} MB/min (half-mean +${rssGrowthMB.toFixed(1)} MB) ceiling=${MAX_RSS_GROWTH_MB_PER_MIN} MB/min ${rssSlope <= MAX_RSS_GROWTH_MB_PER_MIN ? 'OK' : 'over (not a breach)'}`);
      sloRows.push(`${'pool waiting fraction'.padEnd(44)} ${(waitingFraction * 100).toFixed(1)}% ceiling=${(MAX_POOL_WAITING_FRACTION * 100).toFixed(0)}% ${poolOk ? 'OK' : 'BREACH'}`);
      if (!retainedOk) {
        violations.push(`heap retained +${retainedMB.toFixed(1)} MB after a forced collection (settled floor ${heapBaselineMB.toFixed(0)} -> ${heapAfterQuiesceMB.toFixed(0)} MB), ceiling +${MAX_RETAINED_MB} MB — memory degradation`);
      }
      if (!poolOk) violations.push(`pool clients waited in ${(waitingFraction * 100).toFixed(1)}% of samples, ceiling ${(MAX_POOL_WAITING_FRACTION * 100).toFixed(0)}%`);
    } else {
      violations.push(`only ${steadySampleCount} memory/pool samples collected — sampling failed (run longer or sample faster)`);
    }
    // An unforced read measures working set, not retention: say so rather than passing quietly.
    if (!gcForced) violations.push('the quiesce could not force a collection (--expose-gc is missing from the soak config), so retention was not measured');
    console.log('\nSoak SLO summary:\n' + sloRows.join('\n'));
    expect(violations, `Soak SLO breaches:\n${violations.join('\n')}`).toEqual([]);
  });
});
