import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
let employeeRoles: string[] = [];

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'finance']) tokens[key] = await h.login(key);
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  employeeRoles = me.body.roles as string[];
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const guides = async (key: string) => (await h.call('GET', '/me/guides', { token: tokens[key]! })).body as {
  pendingGuideRoles: string[]; guideSeenRoles: string[];
};
const checked = async (r: { status: number; body: { privilegeChangeRequestId?: string } }) => {
  if (r.status !== 202) return r.status;
  const approved = await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  return approved.status === 200 ? 204 : approved.status;
};
const guideNotifications = async (key: string) => {
  const r = await h.call('GET', '/notifications?page_size=100', { token: tokens[key]! });
  return (r.body.items as { event: string; payload: Record<string, unknown> }[])
    .filter((n) => n.event === 'access_granted' && (n.payload.kind === 'role_guide' || n.payload.kind === 'access_changed'));
};

describe('onboarding state is your own', () => {
  it('starts unfinished, stamps completion once, and can be reopened', async () => {
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.onboardingCompletedAt).toBeNull();
    expect(me.body.pendingGuideRoles).toEqual([]);
    expect(me.body.guideSeenRoles).toEqual([]);

    const done = await h.call('PATCH', '/me/onboarding', { token: tokens.employee!, body: { completed: true } });
    expect(done.status).toBe(200);
    expect(typeof done.body.onboardingCompletedAt).toBe('string');
    const again = await h.call('PATCH', '/me/onboarding', { token: tokens.employee!, body: { completed: true } });
    expect(again.body.onboardingCompletedAt).toBe(done.body.onboardingCompletedAt);
    expect((await h.call('GET', '/me', { token: tokens.employee! })).body.onboardingCompletedAt)
      .toBe(done.body.onboardingCompletedAt);
    // Another account is untouched.
    expect((await h.call('GET', '/me', { token: tokens.finance! })).body.onboardingCompletedAt).toBeNull();

    const reopened = await h.call('PATCH', '/me/onboarding', { token: tokens.employee!, body: { completed: false } });
    expect(reopened.body.onboardingCompletedAt).toBeNull();
  });

  it('refuses anonymous, malformed, and other-account requests', async () => {
    expect((await h.call('PATCH', '/me/onboarding', { body: { completed: true } })).status).toBe(401);
    expect((await h.call('GET', '/me/guides')).status).toBe(401);
    expect((await h.call('POST', '/me/guides/ack', { body: { roleCodes: ['accountant'] } })).status).toBe(401);
    for (const body of [{}, { completed: 'yes' }, { completed: true, userId: h.ids.finance }]) {
      expect((await h.call('PATCH', '/me/onboarding', { token: tokens.employee!, body })).status).toBe(422);
    }
    for (const body of [{}, { roleCodes: [] }, { roleCodes: ['accountant'], userId: h.ids.finance }]) {
      expect((await h.call('POST', '/me/guides/ack', { token: tokens.employee!, body })).status).toBe(422);
    }
  });
});

describe('a granted role makes its guide pending and notifies the account', () => {
  it('pends the new role guide, and only for that account', async () => {
    expect(employeeRoles).not.toContain('accountant');
    const put = await h.call('PUT', `/users/${h.ids.employee}/roles`, {
      token: tokens.cfo!, body: { roleCodes: [...employeeRoles, 'accountant'] },
    });
    expect(await checked(put)).toBe(204);

    expect((await guides('employee')).pendingGuideRoles).toContain('accountant');
    expect((await guides('finance')).pendingGuideRoles).not.toContain('accountant');
    const notes = await guideNotifications('employee');
    expect(notes.some((n) => n.payload.kind === 'role_guide'
      && (n.payload.roleCodes as string[]).includes('accountant')
      && (n.payload.pendingGuideRoles as string[]).includes('accountant'))).toBe(true);
  });

  it('acknowledging moves the guide to seen, idempotently, and only for yourself', async () => {
    // Finance acknowledging the same code does not touch the employee's state.
    await h.call('POST', '/me/guides/ack', { token: tokens.finance!, body: { roleCodes: ['accountant'] } });
    expect((await guides('employee')).pendingGuideRoles).toContain('accountant');

    const ack = await h.call('POST', '/me/guides/ack', { token: tokens.employee!, body: { roleCodes: ['accountant'] } });
    expect(ack.status).toBe(200);
    expect(ack.body.pendingGuideRoles).not.toContain('accountant');
    expect(ack.body.guideSeenRoles).toContain('accountant');
    const again = await h.call('POST', '/me/guides/ack', { token: tokens.employee!, body: { roleCodes: ['accountant'] } });
    expect(again.body).toEqual(ack.body);
  });

  it('a granted capability re-pends the held role guides and notifies', async () => {
    const put = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: tokens.cfo!, body: { overrides: [{ key: 'reports.dashboards', effect: 'allow' }] },
    });
    expect(await checked(put)).toBe(204);
    const state = await guides('employee');
    expect(state.pendingGuideRoles).toContain('accountant');
    expect(state.guideSeenRoles).not.toContain('accountant');
    const notes = await guideNotifications('employee');
    expect(notes.some((n) => (n.payload.capabilityKeys as string[] | undefined)?.includes('reports.dashboards'))).toBe(true);

    // Clearing the override notifies as an access change but pends nothing new.
    const before = (await guideNotifications('employee')).length;
    expect(await checked(await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: tokens.cfo!, body: { overrides: [] },
    }))).toBe(204);
    const after = await guideNotifications('employee');
    expect(after.length).toBe(before + 1);
    expect(after[0]!.payload.kind).toBe('access_changed');
    expect((await guides('employee')).pendingGuideRoles).toContain('accountant');
  });

  it('removing the role takes its guide out of pending and notifies', async () => {
    const put = await h.call('PUT', `/users/${h.ids.employee}/roles`, {
      token: tokens.cfo!, body: { roleCodes: employeeRoles },
    });
    expect(await checked(put)).toBe(204);
    expect((await guides('employee')).pendingGuideRoles).not.toContain('accountant');
    const notes = await guideNotifications('employee');
    expect(notes.some((n) => (n.payload.removedRoleCodes as string[] | undefined)?.includes('accountant'))).toBe(true);

    const audit = await h.pool.query(
      `SELECT count(*)::int AS n FROM audit_log WHERE entity = 'user' AND entity_id = $1 AND action = 'update_profile'`,
      [h.ids.employee],
    );
    expect(audit.rows[0].n).toBeGreaterThan(0);
  });

  it('re-saving the same roles neither pends a guide nor notifies', async () => {
    const before = (await guideNotifications('employee')).length;
    expect((await h.call('PUT', `/users/${h.ids.employee}/roles`, {
      token: tokens.cfo!, body: { roleCodes: employeeRoles },
    })).status).toBe(204);
    expect((await guideNotifications('employee')).length).toBe(before);
  });
});

describe('locations, not factories, in API messages', () => {
  it('names an unknown location as a location', async () => {
    const r = await h.call('POST', '/departments', {
      token: tokens.cfo!,
      body: { siteId: randomUUID(), nameEn: 'Nowhere', nameAr: 'لا مكان' },
    });
    expect(r.status).toBe(422);
    expect(JSON.stringify(r.body)).toContain('Unknown location');
    expect(JSON.stringify(r.body)).not.toContain('factory');
  });
});
