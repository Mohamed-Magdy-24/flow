import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';

const env = {
  PORT: '4000',
  DATABASE_URL: 'postgres://flow:flow@db:5432/flow',
  JWT_ACCESS_SECRET: 'x'.repeat(40),
  JWT_ACCESS_TTL_SECONDS: '900',
  REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: 'http://a.test',
  PAGE_SIZE_DEFAULT: '25',
  PAGE_SIZE_MAX: '100',
  ATTACHMENTS_DIR: '/tmp/flow-test-attachments',
  ATTACHMENT_MAX_BYTES: '10485760',
  CHAT_EDIT_MINUTES: '5',
};

const provider = {
  OIDC_ISSUER: 'https://login.example.com/tenant/v2.0',
  OIDC_CLIENT_ID: 'flow-client',
  OIDC_CLIENT_SECRET: 'provider-secret',
  OIDC_REDIRECT_URI: 'https://flow.example.com/api/v1/auth/oidc/callback',
};

describe('OIDC configuration (#58)', () => {
  it('is disabled and unconfigured by default, empty compose values included', () => {
    const c = loadConfig({ ...env, OIDC_ENABLED: '', OIDC_ISSUER: '', OIDC_CLIENT_SECRET: '' });
    expect(c.oidc.enabled).toBe(false);
    expect(c.oidc.configured).toBe(false);
    expect(c.oidc.missing).toContain('OIDC_ISSUER');
  });

  it('allows pre-staged provider values while disabled', () => {
    const c = loadConfig({ ...env, ...provider });
    expect(c.oidc.enabled).toBe(false);
    expect(c.oidc.configured).toBe(true);
  });

  it('refuses to boot enabled but half-configured, naming the fields', () => {
    expect(() => loadConfig({ ...env, OIDC_ENABLED: 'true', OIDC_ISSUER: provider.OIDC_ISSUER }))
      .toThrow(/OIDC_CLIENT_ID/);
    expect(() => loadConfig({ ...env, ...provider, OIDC_ENABLED: 'true', OIDC_CLIENT_SECRET: '' }))
      .toThrow(/OIDC_CLIENT_SECRET/);
  });

  it('refuses non-https issuer or redirect, and a trailing-slash issuer', () => {
    expect(() => loadConfig({
      ...env, ...provider, OIDC_ENABLED: 'true', OIDC_ISSUER: 'http://login.example.com',
    })).toThrow(/OIDC_ISSUER/);
    expect(() => loadConfig({
      ...env, ...provider, OIDC_ENABLED: 'true',
      OIDC_REDIRECT_URI: 'http://flow.example.com/api/v1/auth/oidc/callback',
    })).toThrow(/OIDC_REDIRECT_URI/);
    expect(() => loadConfig({
      ...env, ...provider, OIDC_ENABLED: 'true', OIDC_ISSUER: `${provider.OIDC_ISSUER}/`,
    })).toThrow(/OIDC_ISSUER/);
  });

  it('accepts loopback http for a local test provider', () => {
    const c = loadConfig({
      ...env,
      OIDC_ENABLED: 'true',
      OIDC_ISSUER: 'http://127.0.0.1:8080/realms/flow',
      OIDC_CLIENT_ID: 'flow-client',
      OIDC_CLIENT_SECRET: 'provider-secret',
      OIDC_REDIRECT_URI: 'http://localhost:4000/api/v1/auth/oidc/callback',
    });
    expect(c.oidc.enabled).toBe(true);
    expect(c.oidc.configured).toBe(true);
  });

  it('parses label, scopes and allowed domains; scopes must keep openid', () => {
    const c = loadConfig({
      ...env, ...provider, OIDC_ENABLED: 'true',
      OIDC_LABEL: 'Company sign-in',
      OIDC_ALLOWED_EMAIL_DOMAINS: 'Example.com, @corp.example.com',
    });
    expect(c.oidc.label).toBe('Company sign-in');
    expect(c.oidc.allowedEmailDomains).toEqual(['example.com', 'corp.example.com']);
    expect(() => loadConfig({ ...env, ...provider, OIDC_SCOPES: 'email profile' }))
      .toThrow(/OIDC_SCOPES/);
  });
});
