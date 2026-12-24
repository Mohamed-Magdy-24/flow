import { queries } from '../api/queries';

/**
 * Outside-app notifications for the web client (Web Push).
 *
 * Nothing here runs on page load: the service worker is registered and the
 * browser permission is asked only from {@link enableWebPush}, which the
 * preferences screen calls from an explicit click. Reading state
 * ({@link getWebPushState}) registers nothing and prompts for nothing — it
 * asks the server whether Web Push is configured and looks for a
 * registration that already exists.
 *
 * The worker itself (public/push-sw.js) caches nothing and holds no
 * credential; the subscription endpoint and keys are registered with the
 * server under the signed-in account, and removed from both sides on
 * disable.
 */

export type WebPushState = 'unsupported' | 'insecure' | 'not-configured' | 'denied' | 'off' | 'on';

export type PushLocale = 'ar' | 'en';

export class WebPushError extends Error {
  constructor(readonly code: 'unsupported' | 'insecure' | 'not-configured' | 'denied' | 'dismissed' | 'invalid-subscription') {
    super(code);
  }
}

const SERVICE_WORKER_URL = '/push-sw.js';
const DEFAULT_PATH = '/notifications';

/** Push needs a secure context (HTTPS, or localhost) plus the three browser APIs. */
export function webPushSupport(): 'ok' | 'unsupported' | 'insecure' {
  if (typeof window === 'undefined') return 'unsupported';
  if (!window.isSecureContext) return 'insecure';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return 'ok';
}

/**
 * A notification may only ever open a path on this origin; anything else
 * falls back to the notifications screen. Mirrored in public/push-sw.js,
 * which cannot import this module.
 */
export function safeNotificationPath(value: unknown, origin: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) return DEFAULT_PATH;
  if (value.includes('\\')) return DEFAULT_PATH;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return DEFAULT_PATH;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_PATH;
  }
}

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

async function existingRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  const registration = await navigator.serviceWorker.getRegistration('/');
  // Only ever touch our own worker, never some other registration.
  const script = registration?.active?.scriptURL ?? registration?.installing?.scriptURL ?? registration?.waiting?.scriptURL;
  return script && new URL(script).pathname === SERVICE_WORKER_URL ? registration : undefined;
}

async function existingSubscription(): Promise<PushSubscription | null> {
  const registration = await existingRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

/** Current state for the preferences screen. Registers and prompts for nothing. */
export async function getWebPushState(): Promise<WebPushState> {
  const support = webPushSupport();
  if (support !== 'ok') return support;
  const config = await queries.pushConfig();
  if (!config.webPushConfigured || !config.webPushPublicKey) return 'not-configured';
  if (Notification.permission === 'denied') return 'denied';
  return (await existingSubscription()) ? 'on' : 'off';
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a || a.byteLength !== b.byteLength) return false;
  const view = new Uint8Array(a);
  return view.every((byte, i) => byte === b[i]);
}

/**
 * Turn outside notifications on for this browser. Call only from a click:
 * this is where permission is requested and the worker is registered.
 */
export async function enableWebPush(locale: PushLocale): Promise<void> {
  const support = webPushSupport();
  if (support !== 'ok') throw new WebPushError(support);
  const config = await queries.pushConfig();
  if (!config.webPushConfigured || !config.webPushPublicKey) throw new WebPushError('not-configured');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new WebPushError(permission === 'denied' ? 'denied' : 'dismissed');

  const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: '/', updateViaCache: 'none' });
  const applicationServerKey = urlBase64ToUint8Array(config.webPushPublicKey);
  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !sameKey(subscription.options.applicationServerKey, applicationServerKey)) {
    // The server's key changed; the old subscription can never be used again.
    await subscription.unsubscribe().catch(() => false);
    subscription = null;
  }
  const created = !subscription;
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
  try {
    await queries.putPushSubscription(subscriptionBody(subscription, locale));
  } catch (err) {
    // Do not leave a live browser subscription the server does not know.
    if (created) await subscription.unsubscribe().catch(() => false);
    throw err;
  }
}

/** Turn outside notifications off: server row first, then the browser, then the worker. */
export async function disableWebPush(): Promise<void> {
  if (webPushSupport() !== 'ok') return;
  const registration = await existingRegistration();
  const subscription = registration ? await registration.pushManager.getSubscription() : null;
  let serverError: unknown = null;
  if (subscription) {
    try {
      await queries.deletePushSubscription(subscription.endpoint);
    } catch (err) {
      serverError = err;
    }
    await subscription.unsubscribe().catch(() => false);
  }
  await registration?.unregister().catch(() => false);
  if (serverError) throw serverError;
}

/**
 * The browser rotated the subscription while a tab was open (the worker
 * posts a message): re-register the current endpoint under this account.
 * A no-op when notifications are off — this never turns them on.
 */
export async function resyncWebPushSubscription(locale: PushLocale): Promise<boolean> {
  if (webPushSupport() !== 'ok' || Notification.permission !== 'granted') return false;
  const subscription = await existingSubscription();
  if (!subscription) return false;
  await queries.putPushSubscription(subscriptionBody(subscription, locale));
  return true;
}

export async function sendTestWebPush(): Promise<void> {
  await queries.pushTest();
}
