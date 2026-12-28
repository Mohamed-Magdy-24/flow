import { WebPushError, type PushLocale } from './web-push-types';

/** Encoding a browser push subscription for the server. */

/** The VAPID public key arrives base64url-encoded; subscribe() wants bytes. */
export function urlBase64ToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const cleaned = base64Url.trim();
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(cleaned)) throw new WebPushError('not-configured');
  const padding = '='.repeat((4 - (cleaned.length % 4)) % 4);
  const base64 = (cleaned + padding).replace(/-/g, '+').replace(/_/g, '/');
  let raw: string;
  try {
    raw = atob(base64);
  } catch {
    throw new WebPushError('not-configured');
  }
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export interface SubscriptionLike {
  endpoint: string;
  expirationTime: number | null;
  toJSON(): { endpoint?: string; expirationTime?: number | null; keys?: { p256dh?: string; auth?: string } };
}

/** The exact body PUT /push/subscriptions expects for this browser. */
export function subscriptionBody(subscription: SubscriptionLike, locale: PushLocale) {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!subscription.endpoint || !p256dh || !auth) throw new WebPushError('invalid-subscription');
  return {
    channel: 'web' as const,
    platform: 'web' as const,
    locale,
    endpoint: subscription.endpoint,
    keys: { p256dh, auth },
    expirationTime: subscription.expirationTime ?? json.expirationTime ?? null,
  };
}
