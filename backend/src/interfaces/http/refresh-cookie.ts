import type { IncomingHttpHeaders } from 'node:http';
import { API_PREFIX } from '../../shared/constants.js';

// The refresh token lives only in an HttpOnly cookie, never in a response body or script-readable storage.
// Refresh and logout also require a custom header: a cross-site form cannot set it,
// and a cross-origin fetch needs a CORS preflight that only allowed origins pass.
export const REFRESH_COOKIE = 'flow_rt';
// Marks a "remember me" session so refresh re-issues a long-lived cookie. Cookies come back
// without their attributes, so the lifetime choice has to travel in a value of its own.
// It carries nothing sensitive: the refresh token itself never leaves the HttpOnly cookie.
export const REMEMBER_COOKIE = 'flow_rt_keep';
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'flow';

// Both cookies are scoped to the whole API, not only /auth: the password change (under /me) and the sessions
// list (under /me/sessions) read the session's family and its remember choice, so the browser must send them there.
export const REFRESH_COOKIE_PATH = API_PREFIX;
export const REMEMBER_COOKIE_PATH = API_PREFIX;
// Older releases scoped both cookies to the auth routes. Every sign-in and sign-out also expires those copies,
// so a browser never keeps two different refresh tokens side by side.
const LEGACY_COOKIE_PATH = `${API_PREFIX}/auth`;

export function legacyCookieClears(secure: boolean): string[] {
  return [
    [`${REFRESH_COOKIE}=`, `Path=${LEGACY_COOKIE_PATH}`, 'HttpOnly', 'SameSite=Strict', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; '),
    [`${REMEMBER_COOKIE}=`, `Path=${LEGACY_COOKIE_PATH}`, 'SameSite=Strict', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; '),
  ];
}

// A null ttlSeconds writes a session cookie (no Max-Age): the browser drops it when it
// closes, which is what an unchecked "remember me" means. The token itself still expires
// server-side; nothing about the session outlives its normal lifetime.
export function refreshCookieSet(token: string, ttlSeconds: number | null, secure: boolean): string {
  return [
    `${REFRESH_COOKIE}=${token}`,
    `Path=${REFRESH_COOKIE_PATH}`,
    'HttpOnly',
    'SameSite=Strict',
    ...(ttlSeconds === null ? [] : [`Max-Age=${ttlSeconds}`]),
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

/**
 * The Set-Cookie lines for a new session. rememberMe=true gives the refresh cookie a lifetime and sets the flag;
 * false gives a session cookie and clears any stale flag. Legacy copies are expired in every case.
 * Every sign-in path goes through here so they cannot drift apart.
 */
export function sessionCookies(refreshToken: string, rememberMe: boolean, o: { secure: boolean; refreshTtlSeconds: number; rememberFlagSeconds: number }): string[] {
  return [
    refreshCookieSet(refreshToken, rememberMe ? o.refreshTtlSeconds : null, o.secure),
    rememberMe ? rememberCookieSet(o.secure, o.rememberFlagSeconds) : rememberCookieClear(o.secure),
    ...legacyCookieClears(o.secure),
  ];
}

/** The flag lives as long as the longest sign-in can (the absolute lifetime), so it never expires before the session it describes. */
export function rememberCookieSet(secure: boolean, maxAgeSeconds: number): string {
  return [`${REMEMBER_COOKIE}=1`, `Path=${REMEMBER_COOKIE_PATH}`, 'SameSite=Strict', `Max-Age=${maxAgeSeconds}`, ...(secure ? ['Secure'] : [])].join('; ');
}

/** Expires the remember flag at its current path. Legacy copies are expired by legacyCookieClears. */
export function rememberCookieClear(secure: boolean): string {
  return [`${REMEMBER_COOKIE}=`, `Path=${REMEMBER_COOKIE_PATH}`, 'SameSite=Strict', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; ');
}

/** Expires the refresh cookie and the remember flag at every path they have ever been written to. */
export function refreshCookieClear(secure: boolean): string[] {
  return [
    [`${REFRESH_COOKIE}=`, `Path=${REFRESH_COOKIE_PATH}`, 'HttpOnly', 'SameSite=Strict', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; '),
    rememberCookieClear(secure),
    ...legacyCookieClears(secure),
  ];
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() !== name) continue;
    const value = part.slice(idx + 1).trim();
    return value.length > 0 ? value : undefined;
  }
  return undefined;
}

export function hasCsrfHeader(headers: IncomingHttpHeaders): boolean {
  return headers[CSRF_HEADER] === CSRF_VALUE;
}
