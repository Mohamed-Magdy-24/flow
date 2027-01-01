#!/usr/bin/env node
// The thresholds in vitest.config.ts are a hard floor, but a feature can land with a hundred
// uncovered statements, clear those thresholds, and still drag the product backwards - that is
// how the automation engine arrived. This compares the run's totals with the recorded baseline
// and fails on any metric that moved down, so a green suite cannot hide less proof than
// yesterday's. Raise backend/test/fixtures/coverage-baseline.json in the change that earns it.
import { readFileSync } from 'node:fs';

const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const summary = read('../coverage/coverage-summary.json');
const baseline = read('../test/fixtures/coverage-baseline.json');

// A percentage measured from counts wobbles between runs of the same tree (branch coverage on one
// tree measured 78.53% and 78.55%). Anything inside this tolerance is the same measurement, so it
// counts as level and cannot fail a run on its own noise; anything beyond it still fails.
const TOLERANCE = 0.05;

const metrics = ['lines', 'statements', 'functions', 'branches'];
let dropped = false;
let raised = false;

for (const metric of metrics) {
  const now = summary.total[metric].pct;
  const floor = baseline[metric];
  const state = now < floor - TOLERANCE ? 'DROPPED' : now > floor + TOLERANCE ? 'above' : 'level';
  if (state === 'DROPPED') dropped = true;
  if (state === 'above') raised = true;
  console.log(`${metric.padEnd(10)} ${String(now).padStart(6)}%   baseline ${String(floor).padStart(6)}%   ${state}   (tolerance ${TOLERANCE} points)`);
}

if (dropped) {
  console.error(`\nCoverage moved down more than ${TOLERANCE} points against the baseline. Add the tests; do not lower the baseline to pass.`);
  process.exit(1);
}
if (raised) {
  console.log(`\nCoverage is more than ${TOLERANCE} points above the baseline: raise backend/test/fixtures/coverage-baseline.json in this change so the floor follows it up.`);
}
