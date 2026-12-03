import { beforeEach, describe, expect, it } from 'vitest';
import { tokenStore } from './token-store';

describe('tokenStore', () => {
  beforeEach(() => {
    tokenStore.clear();
    sessionStorage.clear();
  });

  it('keeps the access token in memory only, never in browser storage', () => {
    tokenStore.set('access-1');
    expect(tokenStore.getAccess()).toBe('access-1');
    expect(sessionStorage.getItem('flow.access')).toBeNull();
    expect(sessionStorage.getItem('flow.refresh')).toBeNull();
    expect(localStorage.getItem('flow.access')).toBeNull();
  });

  it('clears the access token on clear', () => {
    tokenStore.set('access-2');
    tokenStore.clear();
    expect(tokenStore.getAccess()).toBeNull();
    expect(sessionStorage.getItem('flow.access')).toBeNull();
  });

  it('notifies subscribers on change', () => {
    let calls = 0;
    const off = tokenStore.subscribe(() => calls++);
    tokenStore.set('a');
    tokenStore.clear();
    off();
    tokenStore.set('b');
    expect(calls).toBe(2);
  });
});
