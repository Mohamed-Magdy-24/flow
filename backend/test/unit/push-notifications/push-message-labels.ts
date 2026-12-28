import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/env.js';
import { NOTIFICATION_EVENTS } from '../../../src/domain/notification-events.js';
import { PUSH_LABELS, isSafePushEndpoint, pushMessageFor, subscriptionFingerprint } from '../../../src/domain/push.js';

export const baseEnv = {
  PORT: '4000',
  DATABASE_URL: 'postgres://flow:flow@localhost:5432/flow',
  JWT_ACCESS_SECRET: 'test-secret-that-is-long-enough-123456',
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

export function vapidPair() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const pub = publicKey.export({ format: 'jwk' }) as { x: string; y: string };
  const priv = privateKey.export({ format: 'jwk' }) as { d: string };
  const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, 'base64url'), Buffer.from(pub.y, 'base64url')]);
  return { publicKey: raw.toString('base64url'), privateKey: priv.d };
}

describe('push message labels', () => {
  it('labels every notification event in English and Arabic, generically', () => {
    for (const event of NOTIFICATION_EVENTS) {
      expect(PUSH_LABELS[event].en.length, event).toBeGreaterThan(3);
      expect(PUSH_LABELS[event].ar.length, event).toBeGreaterThan(3);
      const en = pushMessageFor(event, 'en', { notificationId: 'n1', documentId: 'd1' });
      const ar = pushMessageFor(event, 'ar', { notificationId: 'n1', documentId: null });
      expect(en.body).toContain(PUSH_LABELS[event].en);
      expect(ar.body).toContain(PUSH_LABELS[event].ar);
      // Actionable events carry the native Approve/Return category (#36);
      // every other event is a plain update. No paper content rides along.
      const actionable = ['awaiting_action', 'step_reminder', 'step_escalated', 'document_forwarded', 'document_reassigned'].includes(event);
      expect(en.data).toEqual({
        event, locale: 'en', notificationId: 'n1', documentId: 'd1', tag: 'n1', url: '/documents/d1', route: '/documents/d1',
        ...(actionable ? { category: 'paper_approval', actions: 'approve,return' } : { category: 'paper_update' }),
      });
      expect(ar.data).toEqual({ event, locale: 'ar', notificationId: 'n1', tag: 'n1', url: '/notifications', route: '/notifications', category: 'paper_update' });
    }
    // The events that used to bypass the preference list are covered too.
    expect(NOTIFICATION_EVENTS).toContain('paper_spawned');
    expect(NOTIFICATION_EVENTS).toContain('automation_notify');
    expect(NOTIFICATION_EVENTS).toContain('automation_run_failed');
  });

  it('falls back generically for an unknown event', () => {
    expect(pushMessageFor('something_new', 'en', { notificationId: 'n', documentId: null }).body).toContain(
      'new notification',
    );
  });
});

describe('push configuration', () => {
  it('is off by default and empty strings count as unset', () => {
    const c = loadConfig({ ...baseEnv, FCM_PROJECT_ID: '', WEB_PUSH_VAPID_PUBLIC_KEY: '  ', PUSH_BATCH: '' });
    expect(c.push.fcm).toBeNull();
    expect(c.push.webPush).toBeNull();
    expect(c.push.batch).toBe(50);
    expect(c.push.maxDevicesPerUser).toBe(10);
  });

  it('refuses a half-configured channel, naming fields without values', () => {
    expect(() => loadConfig({ ...baseEnv, FCM_PROJECT_ID: 'flow-prod' })).toThrow('FCM_CLIENT_EMAIL');
    expect(() => loadConfig({ ...baseEnv, WEB_PUSH_VAPID_SUBJECT: 'mailto:ops@x.test' })).toThrow(
      'WEB_PUSH_VAPID_PUBLIC_KEY',
    );
  });

  it('accepts a full FCM service account and unfolds escaped newlines', () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const pem = privateKey.export({ format: 'pem', type: 'pkcs8' }) as string;
    const c = loadConfig({
      ...baseEnv,
      FCM_PROJECT_ID: 'flow-prod-1',
      FCM_CLIENT_EMAIL: 'push@flow-prod-1.iam.gserviceaccount.com',
      FCM_PRIVATE_KEY: pem.replace(/\n/g, '\\n'),
    });
    expect(c.push.fcm?.projectId).toBe('flow-prod-1');
    expect(c.push.fcm?.privateKey).toBe(pem);
  });

  it('accepts a matching VAPID pair and refuses a mismatched one', () => {
    const pair = vapidPair();
    const ok = loadConfig({
      ...baseEnv,
      WEB_PUSH_VAPID_PUBLIC_KEY: pair.publicKey,
      WEB_PUSH_VAPID_PRIVATE_KEY: pair.privateKey,
      WEB_PUSH_VAPID_SUBJECT: 'mailto:ops@x.test',
    });
    expect(ok.push.webPush?.publicKey).toBe(pair.publicKey);
    expect(() =>
      loadConfig({
        ...baseEnv,
        WEB_PUSH_VAPID_PUBLIC_KEY: pair.publicKey,
        WEB_PUSH_VAPID_PRIVATE_KEY: vapidPair().privateKey,
        WEB_PUSH_VAPID_SUBJECT: 'mailto:ops@x.test',
      }),
    ).toThrow('WEB_PUSH_VAPID_PRIVATE_KEY');
  });

  it('refuses a lease that cannot outlast one send', () => {
    expect(() => loadConfig({ ...baseEnv, PUSH_TIMEOUT_MS: '60000', PUSH_LEASE_SECONDS: '30' })).toThrow(
      'PUSH_LEASE_SECONDS',
    );
  });
});

describe('subscription identity and endpoint safety', () => {
  it('fingerprints by token or endpoint, stably', () => {
    const a = subscriptionFingerprint({ channel: 'fcm', token: 'tok-1' });
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(subscriptionFingerprint({ channel: 'fcm', token: 'tok-1' })).toBe(a);
    expect(subscriptionFingerprint({ channel: 'fcm', token: 'tok-2' })).not.toBe(a);
  });

  it('accepts real push endpoints and refuses private targets', () => {
    expect(isSafePushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isSafePushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
    expect(isSafePushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isSafePushEndpoint('https://127.0.0.1/hook')).toBe(false);
    expect(isSafePushEndpoint('https://192.168.1.10/hook')).toBe(false);
    expect(isSafePushEndpoint('https://localhost/hook')).toBe(false);
    expect(isSafePushEndpoint('https://printer.local/hook')).toBe(false);
    expect(isSafePushEndpoint('https://push.example.com:8443/hook')).toBe(false);
  });
});
