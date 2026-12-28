import { createDecipheriv, createECDH, createHmac, createVerify, generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PUSH_LABELS, pushMessageFor } from '../../../src/domain/push.js';
import { FcmClient, fcmMessageBody, fcmServiceAccountJwt } from '../../../src/infrastructure/push/fcm-client.js';
import { WebPushClient, encryptWebPushPayload, vapidJwt } from '../../../src/infrastructure/push/web-push-client.js';
import { vapidPair } from './push-message-labels.js';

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
    expect(body.message.data).toEqual({ event: 'awaiting_action', locale: 'ar', notificationId: 'n1', documentId: 'd1', tag: 'n1', url: '/documents/d1', route: '/documents/d1', category: 'paper_approval', actions: 'approve,return' });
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
