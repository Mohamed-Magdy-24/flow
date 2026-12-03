import { describe, expect, it } from 'vitest';
import { hasCsrfHeader, readCookie, refreshCookieClear, refreshCookieSet } from '../../src/interfaces/http/refresh-cookie.js';

describe('refresh cookie helpers', () => {
  it('sets HttpOnly, SameSite=Strict, auth-path scope and the TTL', () => {
    const c = refreshCookieSet('abc', 3600, false);
    expect(c).toBe('flow_rt=abc; Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=3600');
  });

  it('adds Secure in production', () => {
    expect(refreshCookieSet('abc', 60, true)).toContain('; Secure');
    expect(refreshCookieClear(true)).toContain('; Secure');
  });

  it('clears with Max-Age=0', () => {
    expect(refreshCookieClear(false)).toBe('flow_rt=; Path=/api/v1/auth; HttpOnly; SameSite=Strict; Max-Age=0');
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
