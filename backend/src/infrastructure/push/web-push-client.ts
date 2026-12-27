import { createCipheriv, createECDH, createHmac, createPrivateKey, createSign, randomBytes } from 'node:crypto';
import type { WebPushConfig } from '../../config/push-config.js';
import { PushSendError, type PushMessage } from '../../domain/push.js';
import type { PushFetch } from './fcm-client.js';
import { publicDestination } from '../../domain/approved-destination.js';
import { pinnedRequest } from '../../shared/pinned-outbound.js';

const b64url = (value: string): string => Buffer.from(value, 'utf8').toString('base64url');
const hmac = (key: Buffer, data: Buffer): Buffer => createHmac('sha256', key).update(data).digest();

/** The VAPID identification JWT (ES256): who is sending, to which push service, until when. */
export function vapidJwt(config: WebPushConfig, endpoint: string, nowSeconds: number): string {
  const header = b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64url(
    JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSeconds + 12 * 3600, sub: config.subject }),
  );
  const pub = Buffer.from(config.publicKey, 'base64url');
  const key = createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: pub.subarray(1, 33).toString('base64url'),
      y: pub.subarray(33, 65).toString('base64url'),
      d: config.privateKey,
    },
    format: 'jwk',
  });
  const signer = createSign('SHA256');
  signer.update(`${header}.${claims}`);
  // JOSE wants the raw r||s pair, not the DER form Node signs by default.
  const signature = signer.sign({ key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `${header}.${claims}.${signature}`;
}

/**
 * RFC 8291 message encryption with the aes128gcm content encoding (RFC 8188): an
 * ephemeral P-256 ECDH against the subscription's p256dh key, the auth secret mixed in,
 * then AES-128-GCM under a key and nonce derived from a fresh salt. Only the browser
 * holding the subscription private key can read the result; the push service cannot.
 */
export function encryptWebPushPayload(
  payload: Buffer,
  keys: { p256dh: string; auth: string },
  salt: Buffer = randomBytes(16),
  ephemeral: ReturnType<typeof createECDH> = createECDH('prime256v1'),
): Buffer {
  const uaPublic = Buffer.from(keys.p256dh, 'base64url');
  const authSecret = Buffer.from(keys.auth, 'base64url');
  ephemeral.generateKeys();
  const asPublic = ephemeral.getPublicKey();
  const ecdhSecret = ephemeral.computeSecret(uaPublic);

  const prkKey = hmac(authSecret, ecdhSecret);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), uaPublic, asPublic]);
  const ikm = hmac(prkKey, Buffer.concat([keyInfo, Buffer.from([1])]));

  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0', 'utf8'), Buffer.from([1])])).subarray(0, 12);

  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  // 0x02 is the last-record padding delimiter; the record size leaves room for it.
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.concat([payload, Buffer.from([2])])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);

  const header = Buffer.alloc(16 + 4 + 1);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header[20] = asPublic.length;
  return Buffer.concat([header, asPublic, ciphertext]);
}

/** Web Push (RFC 8030) with VAPID identification; no library, the three RFCs are small. */
export class WebPushClient {
  constructor(
    private readonly config: WebPushConfig,
    private readonly timeoutMs: number,
    private readonly ttlSeconds: number,
    private readonly fetchFn?: PushFetch,
    private readonly now: () => number = Date.now,
  ) {}

  async send(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    message: PushMessage,
  ): Promise<void> {
    const payload = Buffer.from(JSON.stringify(message), 'utf8');
    let res: Response;
    try {
      // A subscription endpoint is user-supplied, so it is a public
      // destination: https, public DNS answers only, pinned socket, and no
      // redirect leaves the push service origin. The payload is encrypted
      // to the subscription keys either way.
      const destination = publicDestination(subscription.endpoint, '/');
      const headers = {
        authorization: `vapid t=${vapidJwt(this.config, subscription.endpoint, Math.floor(this.now() / 1000))}, k=${this.config.publicKey}`,
        'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream',
        ttl: String(this.ttlSeconds),
        urgency: 'high',
      };
      const body = new Uint8Array(encryptWebPushPayload(payload, subscription.keys));
      const signal = AbortSignal.timeout(this.timeoutMs);
      if (this.fetchFn) {
        res = await this.fetchFn(subscription.endpoint, { method: 'POST', headers, body, signal });
      } else {
        const pinned = await pinnedRequest(subscription.endpoint, { destination, method: 'POST', headers, body, signal });
        res = { status: pinned.status, ok: pinned.ok, headers: new Headers(pinned.headers) } as Response;
      }
    } catch {
      throw new PushSendError('webpush_unreachable', true);
    }
    if (res.status >= 200 && res.status < 300) return;
    // The subscription expired or was revoked in the browser: delete the row, never retry.
    if (res.status === 404 || res.status === 410) {
      throw new PushSendError(`webpush_${res.status}`, false, true);
    }
    const retryAfter = Number(res.headers.get('retry-after'));
    throw new PushSendError(
      `webpush_${res.status}`,
      res.status === 429 || res.status >= 500,
      false,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : null,
    );
  }
}
