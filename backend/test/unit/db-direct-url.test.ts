import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';

const env = {
  PORT: '4000',
  DATABASE_URL: 'postgres://flow@pgbouncer:6432/flow',
  DB_PASSWORD: 'p@ss word',
  JWT_ACCESS_SECRET: 'a-strong-random-looking-secret-value-123456',
  JWT_ACCESS_TTL_SECONDS: '900',
  REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: 'http://a.test',
  LOGIN_MAX_FAILURES: '5',
  LOGIN_LOCK_MINUTES: '15',
  RATE_LIMIT_PER_MINUTE: '300',
  LOGIN_RATE_LIMIT_PER_MINUTE: '60',
  PAGE_SIZE_DEFAULT: '25',
  PAGE_SIZE_MAX: '100',
  ATTACHMENTS_DIR: '/tmp/flow-test-attachments',
  ATTACHMENT_MAX_BYTES: '10485760',
  CHAT_EDIT_MINUTES: '5',
};

describe('the direct database address', () => {
  it('falls back to DATABASE_URL when no pooler is in front', () => {
    const c = loadConfig(env);
    expect(c.databaseDirectUrl).toBe(c.databaseUrl);
  });

  it('keeps the pooled and direct addresses apart, password applied to both', () => {
    const c = loadConfig({ ...env, DATABASE_DIRECT_URL: 'postgres://flow@db:5432/flow' });
    expect(new URL(c.databaseUrl).host).toBe('pgbouncer:6432');
    expect(new URL(c.databaseDirectUrl).host).toBe('db:5432');
    expect(decodeURIComponent(new URL(c.databaseDirectUrl).password)).toBe('p@ss word');
  });

  it('refuses a direct address that is not a URL, naming only the field', () => {
    expect(() => loadConfig({ ...env, DATABASE_DIRECT_URL: 'not a url' })).toThrow('DATABASE_DIRECT_URL');
  });
});
