import { describe, expect, it } from 'vitest';

/**
 * The monitoring screen's door.
 *
 * The page was given the narrow view every signed-in person holds, and the sidebar entry was widened with
 * it - but the route guard still asked only for the finance capability, so a normal person who opened the
 * screen met "you have no access to this page". The Arabic pass in the running app found it; this test
 * keeps it from coming back, because the guard is the one place that decides whether the page renders at
 * all.
 */
const APP = (import.meta.glob('/src/App.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['/src/App.tsx'] ?? '';

describe('who may open per-person monitoring', () => {
  it('reads the app at all, so an empty result cannot pass for agreement', () => {
    expect(APP.length).toBeGreaterThan(1000);
  });

  it('lets the narrow capability through the route guard as well as the finance one', () => {
    const route = APP.split('\n').find((line) => line.includes('path="monitoring"'));
    expect(route, 'the monitoring route is in App.tsx').toBeTruthy();
    expect(route).toContain("can('monitoring')");
    expect(route).toContain("can('monitoringDepartment')");
  });

  it('keeps the finance capability in the guard, so the wider view is not lost with it', () => {
    const route = APP.split('\n').find((line) => line.includes('path="monitoring"')) ?? '';
    expect(route).toMatch(/can\('monitoring'\)\s*\|\|/);
  });
});
