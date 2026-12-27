import { createSign } from 'node:crypto';
import type { FcmConfig } from '../../config/push-config.js';
import { PushSendError, type PushMessage } from '../../domain/push.js';
import { publicDestination } from '../../domain/approved-destination.js';
import { pinnedRequest } from '../../shared/pinned-outbound.js';

export type PushFetch = (url: string, init: RequestInit) => Promise<Response>;

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

const b64url = (value: string): string => Buffer.from(value, 'utf8').toString('base64url');

/** The service-account JWT exchanged for an OAuth access token (RS256, one hour). */
export function fcmServiceAccountJwt(config: FcmConfig, nowSeconds: number): string {
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({
      iss: config.clientEmail,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  return `${header}.${claims}.${signer.sign(config.privateKey).toString('base64url')}`;
}

/** The FCM HTTP v1 send body. Data carries ids only — never paper content. */
export function fcmMessageBody(token: string, message: PushMessage, ttlSeconds: number, nowMs: number) {
  return {
    message: {
      token,
      notification: { title: message.title, body: message.body },
      data: message.data,
      android: { priority: 'high', ttl: `${ttlSeconds}s` },
      apns: {
        headers: {
          'apns-priority': '10',
          'apns-expiration': String(Math.floor(nowMs / 1000) + ttlSeconds),
        },
      },
    },
  };
}

interface FcmErrorBody {
  error?: { status?: string; details?: { errorCode?: string }[] };
}

/**
 * Firebase Cloud Messaging over HTTP v1 with a service-account OAuth token, cached until
 * shortly before it expires. No SDK: the JWT, the token exchange and the send are the
 * three calls FCM actually needs, and each is testable with a fake fetch.
 */
export class FcmClient {
  private cached: { token: string; expiresAtMs: number } | null = null;

  constructor(
    private readonly config: FcmConfig,
    private readonly timeoutMs: number,
    private readonly ttlSeconds: number,
    private readonly fetchFn?: PushFetch,
    private readonly now: () => number = Date.now,
  ) {}

  /** Fixed Google endpoints are public destinations: pinned, public DNS only, no redirect out. */
  private async post(url: string, init: RequestInit): Promise<Response> {
    if (this.fetchFn) return this.fetchFn(url, init);
    const pinned = await pinnedRequest(url, {
      destination: publicDestination(url, '/'),
      method: init.method ?? 'POST',
      headers: (init.headers ?? {}) as {[key: string]: string},
      ...(typeof init.body === 'string' ? { body: init.body } : {}),
      ...(init.signal ? { signal: init.signal } : {}),
    });
    return {
      ok: pinned.ok,
      status: pinned.status,
      headers: new Headers(pinned.headers),
      json: async () => JSON.parse(pinned.text) as unknown,
      text: async () => pinned.text,
    } as Response;
  }

  private async accessToken(): Promise<string> {
    if (this.cached && this.cached.expiresAtMs > this.now() + 60_000) return this.cached.token;
    let res: Response;
    try {
      res = await this.post(TOKEN_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion: fcmServiceAccountJwt(this.config, Math.floor(this.now() / 1000)),
        }).toString(),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new PushSendError('fcm_oauth_unreachable', true);
    }
    if (!res.ok) throw new PushSendError(`fcm_oauth_${res.status}`, res.status >= 500 || res.status === 429);
    const body = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
    if (!body?.access_token) throw new PushSendError('fcm_oauth_malformed', true);
    this.cached = {
      token: body.access_token,
      expiresAtMs: this.now() + (body.expires_in ?? 3600) * 1000,
    };
    return body.access_token;
  }

  async send(token: string, message: PushMessage): Promise<void> {
    const accessToken = await this.accessToken();
    let res: Response;
    try {
      res = await this.post(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(this.config.projectId)}/messages:send`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
          body: JSON.stringify(fcmMessageBody(token, message, this.ttlSeconds, this.now())),
          signal: AbortSignal.timeout(this.timeoutMs),
        },
      );
    } catch {
      throw new PushSendError('fcm_unreachable', true);
    }
    if (res.ok) return;
    const body = (await res.json().catch(() => null)) as FcmErrorBody | null;
    const code = body?.error?.details?.find((d) => d.errorCode)?.errorCode ?? body?.error?.status ?? `http_${res.status}`;
    // The app was uninstalled or the token rotated: the device row is deleted, not retried.
    if (code === 'UNREGISTERED' || code === 'INVALID_ARGUMENT' || res.status === 404) {
      throw new PushSendError(`fcm_${code.toLowerCase()}`, false, true);
    }
    if (res.status === 401) this.cached = null;
    const retryAfter = Number(res.headers.get('retry-after'));
    throw new PushSendError(
      `fcm_${code.toLowerCase()}`,
      res.status === 429 || res.status >= 500 || res.status === 401,
      false,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : null,
    );
  }
}
