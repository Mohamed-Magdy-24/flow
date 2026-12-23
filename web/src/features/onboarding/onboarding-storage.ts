import { api } from '../../shared/api/client';
import type { Profile } from '../../shared/api/types';

/**
 * Whether this person has already met Flow.
 *
 * The account is the authority when the API carries the flag
 * (`GET /me` → `onboardingCompletedAt`, set by `PATCH /me/onboarding`
 * `{ completed: true }`), so finishing on one device finishes everywhere.
 * A per-user localStorage marker sits beside it: it keeps the welcome from
 * reappearing on this device while that request is in flight, on a device
 * that finished before the flag existed, or if the request never lands.
 * The marker is keyed by user id, so the next person on a shared device
 * still gets their own first login.
 */
export type OnboardingProfile = Pick<Profile, 'id'> & {
  onboardingCompletedAt?: string | null;
};

const keyFor = (userId: string): string => `flow.onboarding.completed.${userId}`;

export function locallyCompleted(userId: string): boolean {
  try {
    return localStorage.getItem(keyFor(userId)) === '1';
  } catch {
    return false;
  }
}

export function markLocallyCompleted(userId: string): void {
  try {
    localStorage.setItem(keyFor(userId), '1');
  } catch {
    // Private mode: the account flag still carries it.
  }
}

export function onboardingCompleted(profile: OnboardingProfile): boolean {
  return Boolean(profile.onboardingCompletedAt) || locallyCompleted(profile.id);
}

export function shouldShowOnboarding(profile: OnboardingProfile | null, replay: boolean): boolean {
  if (!profile) return false;
  if (replay) return true;
  return !onboardingCompleted(profile);
}

/**
 * Records completion locally first (the screen closes at once), then on the
 * account. A failed request never traps the person in the welcome: the local
 * marker already answered for this device, and the next finish or replay
 * retries the account write.
 */
export async function completeOnboarding(userId: string): Promise<void> {
  markLocallyCompleted(userId);
  await api('/me/onboarding', { method: 'PATCH', body: { completed: true } }).catch(() => undefined);
}
