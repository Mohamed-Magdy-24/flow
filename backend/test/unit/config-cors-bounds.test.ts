import { describe, expect, it } from 'vitest';
import { loadConfig, parseCorsOrigins } from '../../src/config/env.js';

const env = {
  PORT: '4000',
  DATABASE_URL: 'postgres://flow:flow@localhost:5432/flow',
  JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-1234',
  JWT_ACCESS_TTL_SECONDS: '900',
  REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: 'http://a.test, http://b.test',
  PAGE_SIZE_DEFAULT: '25',
  PAGE_SIZE_MAX: '100',
  ATTACHMENTS_DIR: '/tmp/flow-test-attachments',
  ATTACHMENT_MAX_BYTES: '10485760',
  CHAT_EDIT_MINUTES: '5',
};

describe('CORS origin validation', () => {
  it('accepts exact origins and normalizes a trailing slash, de-duplicated', () => {
    expect(parseCorsOrigins('https://flow.example.com/, https://flow.example.com, http://localhost:8080'))
      .toEqual(['https://flow.example.com', 'http://localhost:8080']);
    expect(loadConfig(env).corsOrigins).toEqual(['http://a.test', 'http://b.test']);
  });

  it('refuses wildcard, opaque, non-http, credentialed and path-carrying origins at boot', () => {
    for (const bad of ['*', 'null', 'ftp://a.test', 'https://user:pass@a.test', 'https://a.test/app', 'https://a.test/?x=1', 'a.test', 'https://a.test,,https://b.test', '']) {
      expect(parseCorsOrigins(bad)).toBeNull();
      expect(() => loadConfig({ ...env, CORS_ORIGINS: bad })).toThrow('CORS_ORIGINS');
    }
  });
});

describe('resource bounds', () => {
  it('refuses an unbounded page size and a default above the maximum', () => {
    expect(() => loadConfig({ ...env, PAGE_SIZE_MAX: '100000' })).toThrow('PAGE_SIZE_MAX');
    expect(() => loadConfig({ ...env, PAGE_SIZE_DEFAULT: '200' })).toThrow('PAGE_SIZE_DEFAULT');
    expect(loadConfig({ ...env, PAGE_SIZE_MAX: '1000', PAGE_SIZE_DEFAULT: '1000' }).pageSizeMax).toBe(1000);
  });

  it('refuses a multi-day access token lifetime', () => {
    expect(() => loadConfig({ ...env, JWT_ACCESS_TTL_SECONDS: '604800' })).toThrow('JWT_ACCESS_TTL_SECONDS');
    expect(loadConfig({ ...env, JWT_ACCESS_TTL_SECONDS: '86400' }).jwtAccessTtlSeconds).toBe(86400);
  });
});
