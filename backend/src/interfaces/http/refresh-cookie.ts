import type { IncomingHttpHeaders } from 'node:http';

// The refresh token lives only in an HttpOnly cookie scoped to the auth routes.
// Refresh and logout also require a custom header: a cross-site form cannot set it,
// and a cross-origin fetch needs a CORS preflight that only allowed origins pass.
export const REFRESH_COOKIE = 'flow_rt';
// Marks a "remember me" session so refresh re-issues a long-lived cookie. Cookies come back
// without their attributes, so the lifetime choice has to travel in a value of its own.
// It carries nothing sensitive: the refresh token itself never leaves the HttpOnly cookie.
export const REMEMBER_COOKIE = 'flow_rt_keep';
export const CSRF_HEADER = 'x-requested-with';
export const CSRF_VALUE = 'flow';
// The cookies must reach /me/password and /me/sessions too (they read the session's family and its
// remember choice), so they are scoped to the whole API, not only /auth. They were scoped to /auth
// before; every response also expires that old copy so a browser never sends two different tokens.
export const REFRESH_COOKIE_PATH = '/api/v1';
const LEGACY_COOKIE_PATH = '/api/v1/auth';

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

export function rememberCookieSet(secure: boolean): string {
  return [`${REMEMBER_COOKIE}=1`, `Path=${REFRESH_COOKIE_PATH}`, 'SameSite=Strict', `Max-Age=${365 * 86400}`, ...(secure ? ['Secure'] : [])].join('; ');
}

export function rememberCookieClear(secure: boolean): string {
  return [`${REMEMBER_COOKIE}=`, `Path=${REFRESH_COOKIE_PATH}`, 'SameSite=Strict', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; ');
}

export function refreshCookieClear(secure: boolean): string[] {
  return [
    ...legacyCookieClears(secure),
    [`${REFRESH_COOKIE}=`, `Path=${REFRESH_COOKIE_PATH}`, 'HttpOnly', 'SameSite=Strict', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; '),
    [`${REMEMBER_COOKIE}=`, `Path=${REFRESH_COOKIE_PATH}`, 'SameSite=Strict', 'Max-Age=0', ...(secure ? ['Secure'] : [])].join('; '),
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
