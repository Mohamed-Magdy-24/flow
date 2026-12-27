import type { Profile } from '../api/types';

/**
 * The screen asks the same authority the request path asks: the server's answer for this action,
 * which is the rules. There is deliberately no fallback to the role list - a second authority that
 * only speaks when the first is silent is wrong quietly, and only on the screens where the API
 * failed. When the server cannot answer, the control is not offered.
 */
export function holdsAction(profile: Profile | null, action: string): boolean {
  return profile?.effective?.[action] === true;
}
