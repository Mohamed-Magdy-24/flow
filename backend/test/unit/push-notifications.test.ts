import { createDecipheriv, createECDH, createHmac, createVerify, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { NOTIFICATION_EVENTS } from '../../src/domain/notification-events.js';
import { PUSH_LABELS, isSafePushEndpoint, pushMessageFor, subscriptionFingerprint } from '../../src/domain/push.js';
import { FcmClient, fcmMessageBody, fcmServiceAccountJwt } from '../../src/infrastructure/push/fcm-client.js';
import { WebPushClient, encryptWebPushPayload, vapidJwt } from '../../src/infrastructure/push/web-push-client.js';

const baseEnv = {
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

function vapidPair() {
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
      expect(en.data).toEqual({ event, notificationId: 'n1', documentId: 'd1', tag: 'n1', url: '/documents/d1', route: '/documents/d1' });
      expect(ar.data).toEqual({ event, notificationId: 'n1', tag: 'n1', url: '/notifications', route: '/notifications' });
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

describe('web push crypto', () => {
  it('encrypts so only the subscription holder can read it (RFC 8291 round trip)', () => {
    const receiver = createECDH('prime256v1');
    receiver.generateKeys();
    const auth = Buffer.alloc(16, 7);
    const keys = {
      p256dh: receiver.getPublicKey().toString('base64url'),
      auth: auth.toString('base64url'),
    };
    const payload = Buffer.from(JSON.stringify({ title: 'Flow', body: 'hello' }), 'utf8');
    const body = encryptWebPushPayload(payload, keys);

    const salt = body.subarray(0, 16);
    expect(body.readUInt32BE(16)).toBe(4096);
    const idLen = body[20]!;
    const asPublic = body.subarray(21, 21 + idLen);
    const ciphertext = body.subarray(21 + idLen);

    const hmac = (key: Buffer, data: Buffer) => createHmac('sha256', key).update(data).digest();
    const secret = receiver.computeSecret(asPublic);
    const prkKey = hmac(auth, secret);
    const ikm = hmac(
      prkKey,
      Buffer.concat([
        Buffer.from('WebPush: info\0', 'utf8'),
        receiver.getPublicKey(),
        asPublic,
        Buffer.from([1]),
      ]),
    );
    const prk = hmac(salt, ikm);
    const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), Buffer.from([1])])).subarray(0, 16);
    const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0', 'utf8'), Buffer.from([1])])).subarray(0, 12);
    const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
    decipher.setAuthTag(ciphertext.subarray(ciphertext.length - 16));
    const plain = Buffer.concat([
      decipher.update(ciphertext.subarray(0, ciphertext.length - 16)),
      decipher.final(),
    ]);
    expect(plain.subarray(0, plain.length - 1)).toEqual(payload);
    expect(plain[plain.length - 1]).toBe(2);
  });

  it('signs a VAPID JWT the public key verifies', () => {
    const pair = vapidPair();
    const config = { ...pair, subject: 'mailto:ops@x.test' };
    const jwt = vapidJwt(config, 'https://push.example.com/send/1', 1_700_000_000);
    const [header, claims, signature] = jwt.split('.');
    expect(JSON.parse(Buffer.from(claims!, 'base64url').toString())).toMatchObject({
      aud: 'https://push.example.com',
      sub: 'mailto:ops@x.test',
    });
    const pub = Buffer.from(pair.publicKey, 'base64url');
    const verifier = createVerify('SHA256');
    verifier.update(`${header}.${claims}`);
    const ok = verifier.verify(
      {
        key: {
          kty: 'EC',
          crv: 'P-256',
          x: pub.subarray(1, 33).toString('base64url'),
          y: pub.subarray(33, 65).toString('base64url'),
        },
        format: 'jwk',
        dsaEncoding: 'ieee-p1363',
      } as never,
      Buffer.from(signature!, 'base64url'),
    );
    expect(ok).toBe(true);
  });

  it('maps 410 to a dead subscription and 503 to a retry', async () => {
    const pair = vapidPair();
    const receiver = createECDH('prime256v1');
    receiver.generateKeys();
    const sub = {
      endpoint: 'https://push.example.com/send/1',
      keys: { p256dh: receiver.getPublicKey().toString('base64url'), auth: Buffer.alloc(16, 1).toString('base64url') },
    };
    const message = pushMessageFor('approved', 'en', { notificationId: 'n', documentId: null });
    const gone = new WebPushClient({ ...pair, subject: 'mailto:ops@x.test' }, 1000, 60, async () =>
      new Response(null, { status: 410 }),
    );
    await expect(gone.send(sub, message)).rejects.toMatchObject({ invalidSubscription: true, retryable: false });
    const busy = new WebPushClient({ ...pair, subject: 'mailto:ops@x.test' }, 1000, 60, async () =>
      new Response(null, { status: 503, headers: { 'retry-after': '120' } }),
    );
    await expect(busy.send(sub, message)).rejects.toMatchObject({ retryable: true, retryAfterMs: 120_000 });
  });
});

describe('fcm client', () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const config = {
    projectId: 'flow-prod-1',
    clientEmail: 'push@flow-prod-1.iam.gserviceaccount.com',
    privateKey: privateKey.export({ format: 'pem', type: 'pkcs8' }) as string,
  };
  const message = pushMessageFor('awaiting_action', 'ar', { notificationId: 'n1', documentId: 'd1' });

  it('builds a service-account JWT and a generic message body', () => {
    const jwt = fcmServiceAccountJwt(config, 1_700_000_000);
    const claims = JSON.parse(Buffer.from(jwt.split('.')[1]!, 'base64url').toString());
    expect(claims).toMatchObject({
      iss: config.clientEmail,
      aud: 'https://oauth2.googleapis.com/token',
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
    });
    const body = fcmMessageBody('device-token', message, 3600, 1_700_000_000_000);
    expect(body.message.token).toBe('device-token');
    expect(body.message.data).toEqual({ event: 'awaiting_action', notificationId: 'n1', documentId: 'd1', tag: 'n1', url: '/documents/d1', route: '/documents/d1' });
    expect(body.message.android.ttl).toBe('3600s');
  });

  it('exchanges the JWT once, caches the token, and sends to the project endpoint', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const client = new FcmClient(config, 1000, 3600, async (url, init) => {
      calls.push({ url, init });
      if (url.includes('oauth2')) {
        return Response.json({ access_token: 'access-1', expires_in: 3600 });
      }
      return Response.json({ name: 'projects/flow-prod-1/messages/1' });
    });
    await client.send('device-token', message);
    await client.send('device-token', message);
    expect(calls).toHaveLength(3); // one token exchange, two sends
    expect(calls[1]!.url).toBe('https://fcm.googleapis.com/v1/projects/flow-prod-1/messages:send');
    expect((calls[1]!.init.headers as Record<string, string>).authorization).toBe('Bearer access-1');
    const sent = JSON.parse(calls[1]!.init.body as string);
    expect(sent.message.notification.body).toContain(PUSH_LABELS.awaiting_action.ar);
  });

  it('maps UNREGISTERED to a dead subscription', async () => {
    const client = new FcmClient(config, 1000, 3600, async (url) => {
      if (url.includes('oauth2')) return Response.json({ access_token: 'a', expires_in: 3600 });
      return Response.json(
        { error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } },
        { status: 404 },
      );
    });
    await expect(client.send('gone', message)).rejects.toMatchObject({
      invalidSubscription: true,
      retryable: false,
    });
  });
});
