import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearPendingGrant, detectGrant, diffGrant, readPendingGrant, snapshotOf, tutorialEntries,
} from './role-grant';
import { locallyCompleted, markLocallyCompleted, shouldShowOnboarding } from './onboarding-storage';

const profile = (roles: string[], effective: { [capabilityKey: string]: boolean }) =>
  ({ id: 'u1', roles, effective }) as Parameters<typeof detectGrant>[0];

beforeEach(() => localStorage.clear());

describe('onboarding completion', () => {
  it('shows on first login, per user', () => {
    expect(shouldShowOnboarding({ id: 'u1' }, false)).toBe(true);
    markLocallyCompleted('u1');
    expect(locallyCompleted('u1')).toBe(true);
    expect(shouldShowOnboarding({ id: 'u1' }, false)).toBe(false);
    // The next person on a shared device still gets their own first login.
    expect(shouldShowOnboarding({ id: 'u2' }, false)).toBe(true);
  });

  it('the account flag wins on a fresh device, and replay always shows', () => {
    expect(shouldShowOnboarding({ id: 'u1', onboardingCompletedAt: '2026-12-23T00:00:00Z' }, false)).toBe(false);
    expect(shouldShowOnboarding({ id: 'u1', onboardingCompletedAt: '2026-12-23T00:00:00Z' }, true)).toBe(true);
    expect(shouldShowOnboarding(null, true)).toBe(false);
  });
});

describe('role grant detection', () => {
  it('the first profile is a baseline, not a grant', () => {
    expect(detectGrant(profile(['standard_user'], { archive: true }))).toBeNull();
  });

  it('a new role and capability announce once and stay pending until dismissed', () => {
    detectGrant(profile(['standard_user'], {}));
    const pending = detectGrant(profile(['standard_user', 'accounts_admin'], { manageSites: true }));
    expect(pending?.roles).toEqual(['accounts_admin']);
    expect(pending?.capabilities).toEqual(['manageSites']);
    // Same profile again: still pending, not re-detected as new.
    expect(detectGrant(profile(['standard_user', 'accounts_admin'], { manageSites: true }))?.capabilities)
      .toEqual(['manageSites']);
    clearPendingGrant('u1');
    expect(readPendingGrant('u1')).toBeNull();
    expect(detectGrant(profile(['standard_user', 'accounts_admin'], { manageSites: true }))).toBeNull();
  });

  it('losing access is not a grant', () => {
    detectGrant(profile(['cfo'], { manageSites: true, viewAudit: true }));
    expect(detectGrant(profile(['standard_user'], {}))).toBeNull();
  });

  it('snapshot keeps only true capabilities, sorted', () => {
    expect(snapshotOf(profile(['b', 'a'], { z: true, y: false, x: true })))
      .toEqual({ roles: ['a', 'b'], capabilities: ['x', 'z'] });
    expect(diffGrant({ roles: ['a'], capabilities: [] }, { roles: ['a', 'b'], capabilities: ['c'] }))
      .toEqual({ roles: ['b'], capabilities: ['c'] });
  });
});

describe('server pending role guides', () => {
  it('announces pendingGuideRoles even on a fresh device with no snapshot', () => {
    const pending = detectGrant({
      ...profile(['accounts_admin'], { manageSites: true }),
      pendingGuideRoles: ['accounts_admin'],
    });
    expect(pending?.roles).toEqual(['accounts_admin']);
  });

  it('drops the local pending copy once the server says none is pending', () => {
    detectGrant({ ...profile(['accounts_admin'], {}), pendingGuideRoles: ['accounts_admin'] });
    expect(readPendingGrant('u1')).not.toBeNull();
    expect(detectGrant({ ...profile(['accounts_admin'], {}), pendingGuideRoles: [] })).toBeNull();
    expect(readPendingGrant('u1')).toBeNull();
  });
});

describe('grant tutorial', () => {
  it('maps pending roles to screens through the server capability catalogue', () => {
    const entries = tutorialEntries({ roles: ['accounts_admin'], capabilities: [] }, [
      { key: 'manageSites', roles: ['accounts_admin'] },
      { key: 'viewAudit', roles: ['cfo'] },
    ]);
    expect(entries.map((e) => e.id)).toEqual(['departments', 'locations']);
  });
  it('walks every screen the new capabilities unlock, in catalogue order', () => {
    const entries = tutorialEntries({ roles: [], capabilities: ['manageDocuments', 'manageSites'] });
    expect(entries.map((e) => e.id)).toEqual([
      'automation', 'canvas', 'cycles', 'departments', 'documentTypes',
      'locations', 'pdfForm', 'scanForm', 'subflowNode',
    ]);
    expect(entries.find((e) => e.id === 'locations')?.route).toBe('/settings/locations');
  });

  it('a role-only grant unlocks no screen, and no longer sends the tour to the Guide about itself', () => {
    // His words: "there is an option for the Guide page inside the Guide page itself, and that is wrong".
    // The grant still gets the tour's intro; what it no longer gets is an entry that opens the Guide from
    // inside the Guide.
    expect(tutorialEntries({ roles: ['cfo'], capabilities: [] })).toEqual([]);
  });
});
