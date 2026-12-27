import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness } from '../../integration/harness.js';
import { SOAK_MINUTES, h, tokens, seedSoak, reportRows, WORKERS, WARMUP_SECONDS, ops, quiesce, heapBaselineMB, gcForced, runStartedAt, runEndedAt, LEAK_MB, retained, makeRetainedHeap, heapAfterQuiesceMB, retainedMB, peakHeapMB, samples, elapsedMin, pct, heapSlope, slopePerMin, rssSlope, heapGrowthMB, rssGrowthMB, waitingFraction, steadySampleCount, violations, p95BudgetFor, sloRows, MAX_RETAINED_MB, MAX_POOL_WAITING_FRACTION, MAX_HEAP_GROWTH_MB_PER_MIN, MAX_RSS_GROWTH_MB_PER_MIN } from './part_0.js';
import { worker, sampler } from './part_1.js';

describe('soak', () => {
  beforeAll(async () => {
    if (SOAK_MINUTES > 55) throw new Error(`SOAK_MINUTES=${SOAK_MINUTES} would outlive the 3600 s access-token TTL; keep it <= 55`);
    if (SOAK_MINUTES < 1) throw new Error(`SOAK_MINUTES=${SOAK_MINUTES} is too short for a soak; use >= 1`);
    // 3600 s access-token TTL: a 15-30 minute soak must not hit token expiry mid-run.
    h.value = await startHarness({ JWT_ACCESS_TTL_SECONDS: '3600' });
    for (const key of ['employee', 'cfo', 'deptmanager', 'accountsadmin']) tokens[key] = await h.value.login(key);
    await seedSoak();
  }, 3_600_000);

  afterAll(async () => {
    await h.value?.stop();
    console.log('\n' + reportRows.join('\n'));
  });

  it(`sustains load for ${SOAK_MINUTES} minutes over the hot flows`, async () => {
    // 1. Warm-up load: the JIT and the allocator ramp up here, so the opening floor is read after it.
    //    Its operations are not counted: a cold first second is not a latency regression.
    await Promise.all(Array.from({ length: WORKERS }, (_, w) => worker(Date.now() + WARMUP_SECONDS * 1000, w)));
    ops.clear();

    // 2. The opening settled floor: load stopped, collection forced, runtime given time to settle.
    const baseline = await quiesce();
    heapBaselineMB.value = baseline.heapMB;
    gcForced.value = baseline.gcForced;

    // 3. The measured window.
    const durationMs = SOAK_MINUTES * 60_000;
    const deadline = Date.now() + durationMs;
    runStartedAt.value = Date.now();
    let sampling = true;
    const samplingDone = sampler(() => !sampling);
    const workers = Array.from({ length: WORKERS }, (_, w) => worker(deadline, w));
    await Promise.all(workers);
    runEndedAt.value = Date.now();
    sampling = false;
    await samplingDone;

    // 4. Deliberate retention, when asked for: the proof that the gate can still go red.
    if (LEAK_MB > 0) retained.push(makeRetainedHeap(LEAK_MB));

    // 5. The closing settled floor. This read, against the opening one, is the leak signal.
    const after = await quiesce();
    heapAfterQuiesceMB.value = after.heapMB;
    retainedMB.value = heapAfterQuiesceMB.value - heapBaselineMB.value;
    peakHeapMB.value = samples.length > 0 ? Math.max(...samples.map((s) => s.heapMB)) : heapAfterQuiesceMB.value;

    const totalOps = [...ops.values()].reduce((a, s) => a + s.total, 0);
    const totalErrors = [...ops.values()].reduce((a, s) => a + s.unexpected, 0);
    elapsedMin.value = (runEndedAt.value - runStartedAt.value) / 60_000;
    reportRows.push(`soak ran ${elapsedMin.value.toFixed(1)} min (target ${SOAK_MINUTES}) with ${WORKERS} workers: ${totalOps} ops, ${totalErrors} unexpected statuses, ${(totalOps / (elapsedMin.value * 60)).toFixed(1)} ops/s`);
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
      heapSlope.value = slopePerMin(slopeSamples.map((s) => s.tMin), slopeSamples.map((s) => s.heapMB));
      rssSlope.value = slopePerMin(slopeSamples.map((s) => s.tMin), slopeSamples.map((s) => s.rssMB));
      // Material growth: mean of the second half of the samples minus the mean of the first half.
      // Reported beside the slope; the gate reads the quiesced floors instead.
      const halfMean = (ys: number[]): number => {
        const half = Math.max(1, Math.floor(ys.length / 2));
        const firstHalf = ys.slice(0, half).reduce((a, b) => a + b, 0) / half;
        const secondHalf = ys.slice(-half).reduce((a, b) => a + b, 0) / half;
        return secondHalf - firstHalf;
      };
      heapGrowthMB.value = halfMean(slopeSamples.map((s) => s.heapMB));
      rssGrowthMB.value = halfMean(slopeSamples.map((s) => s.rssMB));
      const waitingSamples = samples.filter((s) => s.poolWaiting > 0).length;
      const maxPoolTotal = Math.max(...samples.map((s) => s.poolTotal));
      reportRows.push(`memory: ${samples.length} samples over ${elapsedMin.value.toFixed(1)} min — heap during run ${first.heapMB.toFixed(0)} -> ${last.heapMB.toFixed(0)} MB, peak ${peakHeapMB.value.toFixed(0)} MB; quiesced ${heapBaselineMB.value.toFixed(0)} -> ${heapAfterQuiesceMB.value.toFixed(0)} MB (retained ${retainedMB.value >= 0 ? '+' : ''}${retainedMB.value.toFixed(1)} MB)`);
      reportRows.push(`memory slope (information, tracks throughput not retention): heap ${heapSlope.value.toFixed(2)} MB/min, RSS ${rssSlope.value.toFixed(2)} MB/min; RSS ${first.rssMB.toFixed(0)} -> ${last.rssMB.toFixed(0)} MB; collection forced: ${gcForced.value ? 'yes' : 'NO'}`);
      reportRows.push(`pool: max total ${maxPoolTotal} (cap 20), waiting>0 in ${waitingSamples}/${samples.length} samples`);
      waitingFraction.value = waitingSamples / samples.length;
      steadySampleCount.value = slopeSamples.length;
    }
  }, 3_600_000);

  it('meets the soak SLOs (gate)', () => {
    // Duration: the run must actually have sustained the requested window.
    if (elapsedMin.value < SOAK_MINUTES * 0.95) {
      violations.push(`soak ran only ${elapsedMin.value.toFixed(1)} min, target ${SOAK_MINUTES} min`);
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
    if (steadySampleCount.value >= 2) {
      // The gate reads the settled floors, not the slope. Heap growth over a fixed window tracks how
      // much work the run got through (a faster runner does more operations and allocates more), so a
      // slope breach says "this run was fast", not "this process leaks". What survives a forced
      // collection at both ends of the same window is what was actually retained.
      const retainedOk = retainedMB.value <= MAX_RETAINED_MB;
      const poolOk = waitingFraction.value <= MAX_POOL_WAITING_FRACTION;
      sloRows.push(`${'heap retained (quiesced)'.padEnd(44)} ${retainedMB.value >= 0 ? '+' : ''}${retainedMB.value.toFixed(1)} MB (settled ${heapBaselineMB.value.toFixed(0)} -> ${heapAfterQuiesceMB.value.toFixed(0)} MB, peak ${peakHeapMB.value.toFixed(0)} MB) ceiling=+${MAX_RETAINED_MB} MB ${retainedOk ? 'OK' : 'BREACH'}`);
      sloRows.push(`${'heap growth slope (information)'.padEnd(44)} ${heapSlope.value.toFixed(2)} MB/min (half-mean +${heapGrowthMB.value.toFixed(1)} MB) ceiling=${MAX_HEAP_GROWTH_MB_PER_MIN} MB/min ${heapSlope.value <= MAX_HEAP_GROWTH_MB_PER_MIN ? 'OK' : 'over (not a breach)'}`);
      sloRows.push(`${'RSS growth slope (information)'.padEnd(44)} ${rssSlope.value.toFixed(2)} MB/min (half-mean +${rssGrowthMB.value.toFixed(1)} MB) ceiling=${MAX_RSS_GROWTH_MB_PER_MIN} MB/min ${rssSlope.value <= MAX_RSS_GROWTH_MB_PER_MIN ? 'OK' : 'over (not a breach)'}`);
      sloRows.push(`${'pool waiting fraction'.padEnd(44)} ${(waitingFraction.value * 100).toFixed(1)}% ceiling=${(MAX_POOL_WAITING_FRACTION * 100).toFixed(0)}% ${poolOk ? 'OK' : 'BREACH'}`);
      if (!retainedOk) {
        violations.push(`heap retained +${retainedMB.value.toFixed(1)} MB after a forced collection (settled floor ${heapBaselineMB.value.toFixed(0)} -> ${heapAfterQuiesceMB.value.toFixed(0)} MB), ceiling +${MAX_RETAINED_MB} MB — memory degradation`);
      }
      if (!poolOk) violations.push(`pool clients waited in ${(waitingFraction.value * 100).toFixed(1)}% of samples, ceiling ${(MAX_POOL_WAITING_FRACTION * 100).toFixed(0)}%`);
    } else {
      violations.push(`only ${steadySampleCount.value} memory/pool samples collected — sampling failed (run longer or sample faster)`);
    }
    // An unforced read measures working set, not retention: say so rather than passing quietly.
    if (!gcForced.value) violations.push('the quiesce could not force a collection (--expose-gc is missing from the soak config), so retention was not measured');
    console.log('\nSoak SLO summary:\n' + sloRows.join('\n'));
    expect(violations, `Soak SLO breaches:\n${violations.join('\n')}`).toEqual([]);
  });
});
