import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';

const env = {
  PORT: '4000',
  DATABASE_URL: 'postgres://flow:flow@localhost:5432/flow',
  JWT_ACCESS_SECRET: 'a-very-long-test-secret-that-is-not-a-sample-value-123456',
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

describe('empty environment values', () => {
  it('treats empty optional values as unset (Compose passthrough)', () => {
    const c = loadConfig({
      ...env,
      ALERT_WEBHOOK_URL: '',
      REDIS_URL: '',
      DATABASE_DIRECT_URL: '',
      ETA_SIGNING_BRIDGE_URL: '',
      ETA_SIGNING_BRIDGE_TOKEN: '',
      WEB_URL: '',
    });
    expect(c.alerts.webhookUrl).toBeNull();
    expect(c.redisUrl).toBeNull();
    expect(c.eta.signingBridgeUrl).toBeNull();
  });

  it('still rejects a set-but-invalid optional value', () => {
    expect(() => loadConfig({ ...env, ALERT_WEBHOOK_URL: 'http://alerts.example.com/hook' })).toThrow(
      'ALERT_WEBHOOK_URL',
    );
  });
});
