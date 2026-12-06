import { describe, expect, it } from 'vitest';
import { hasCsrfHeader, readCookie, refreshCookieClear, refreshCookieSet } from '../../src/interfaces/http/refresh-cookie.js';

describe('refresh cookie helpers', () => {
  it('sets HttpOnly, SameSite=Strict, API-wide scope and the TTL', () => {
    const c = refreshCookieSet('abc', 3600, false);
    expect(c).toBe('flow_rt=abc; Path=/api/v1; HttpOnly; SameSite=Strict; Max-Age=3600');
  });

  it('adds Secure in production', () => {
    expect(refreshCookieSet('abc', 60, true)).toContain('; Secure');
    expect(refreshCookieClear(true).every((c) => c.includes('; Secure'))).toBe(true);
  });

  it('clears both the refresh and the remember cookies with Max-Age=0', () => {
    const cleared = refreshCookieClear(false);
    expect(cleared).toContain('flow_rt=; Path=/api/v1; HttpOnly; SameSite=Strict; Max-Age=0');
    expect(cleared).toContain('flow_rt_keep=; Path=/api/v1; SameSite=Strict; Max-Age=0');
    // The pre-1.1.3 copies scoped to /auth are expired too.
    expect(cleared).toContain('flow_rt=; Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=0');
    expect(cleared).toContain('flow_rt_keep=; Path=/api/v1/auth; SameSite=Strict; Max-Age=0');
  });

  it('omits Max-Age for a session cookie (remember me off)', () => {
    expect(refreshCookieSet('abc', null, false)).toBe('flow_rt=abc; Path=/api/v1; HttpOnly; SameSite=Strict');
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
