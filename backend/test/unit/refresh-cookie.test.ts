import { describe, expect, it } from 'vitest';
import { hasCsrfHeader, readCookie, refreshCookieClear, refreshCookieSet, rememberCookieClear, rememberCookieSet, sessionCookies } from '../../src/interfaces/http/refresh-cookie.js';

describe('refresh cookie helpers', () => {
  it('sets HttpOnly, SameSite=Strict, auth-path scope and the TTL', () => {
    const c = refreshCookieSet('abc', 3600, false);
    expect(c).toBe('flow_rt=abc; Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=3600');
  });

  it('adds Secure in production', () => {
    expect(refreshCookieSet('abc', 60, true)).toContain('; Secure');
    expect(refreshCookieClear(true).every((c) => c.includes('; Secure'))).toBe(true);
  });

  it('clears both the refresh and the remember cookies with Max-Age=0', () => {
    expect(refreshCookieClear(false)).toEqual([
      'flow_rt=; Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=0',
      'flow_rt_keep=; Path=/api/v1; SameSite=Strict; Max-Age=0',
      'flow_rt_keep=; Path=/api/v1/auth; SameSite=Strict; Max-Age=0',
    ]);
  });

  it('omits Max-Age for a session cookie (remember me off)', () => {
    expect(refreshCookieSet('abc', null, false)).toBe('flow_rt=abc; Path=/api/v1/auth; HttpOnly; SameSite=Strict');
  });

  it('sets the remember flag on the whole API path with the lifetime it is given', () => {
    expect(rememberCookieSet(false, 3600)).toBe('flow_rt_keep=1; Path=/api/v1; SameSite=Strict; Max-Age=3600');
    expect(rememberCookieSet(true, 60)).toContain('; Secure');
  });

  it('the remember flag path covers the password route, which the refresh cookie path does not', () => {
    const flagPath = rememberCookieSet(false, 60).match(/Path=([^;]+)/)![1]!;
    const passwordRoute = '/api/v1/me/password';
    expect(passwordRoute.startsWith(flagPath)).toBe(true);
    expect(passwordRoute.startsWith(refreshCookieSet('x', 1, false).match(/Path=([^;]+)/)![1]!)).toBe(false);
  });

  it('a session-only sign-in clears the remember flag at the current path and the older one', () => {
    expect(rememberCookieClear(false)).toEqual([
      'flow_rt_keep=; Path=/api/v1; SameSite=Strict; Max-Age=0',
      'flow_rt_keep=; Path=/api/v1/auth; SameSite=Strict; Max-Age=0',
    ]);
  });

  it('a session without remember me has no lifetime and clears the flag (sign-up default)', () => {
    const o = { secure: false, refreshTtlSeconds: 2592000, rememberFlagSeconds: 2592000 };
    expect(sessionCookies('tok', false, o)).toEqual([
      'flow_rt=tok; Path=/api/v1/auth; HttpOnly; SameSite=Strict',
      'flow_rt_keep=; Path=/api/v1; SameSite=Strict; Max-Age=0',
      'flow_rt_keep=; Path=/api/v1/auth; SameSite=Strict; Max-Age=0',
    ]);
  });

  it('remember me gives the refresh cookie its lifetime and sets the flag', () => {
    const o = { secure: true, refreshTtlSeconds: 3600, rememberFlagSeconds: 7200 };
    expect(sessionCookies('tok', true, o)).toEqual([
      'flow_rt=tok; Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=3600; Secure',
      'flow_rt_keep=1; Path=/api/v1; SameSite=Strict; Max-Age=7200; Secure',
    ]);
  });

  it('reads a named cookie out of a Cookie header', () => {
    expect(readCookie('a=1; flow_rt=tok123; b=2', 'flow_rt')).toBe('tok123');
    expect(readCookie('flow_rt=first; x=1', 'flow_rt')).toBe('first');
    expect(readCookie('other=1', 'flow_rt')).toBeUndefined();
    expect(readCookie('flow_rt=', 'flow_rt')).toBeUndefined();
    expect(readCookie(undefined, 'flow_rt')).toBeUndefined();
  });

  it('requires the exact CSRF header value', () => {
    expect(hasCsrfHeader({ 'x-requested-with': 'flow' })).toBe(true);
    expect(hasCsrfHeader({ 'x-requested-with': 'other' })).toBe(false);
    expect(hasCsrfHeader({})).toBe(false);
  });
});
