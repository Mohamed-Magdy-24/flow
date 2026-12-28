import { ApiError } from '../api/client';
import { queries } from '../api/queries';
import { subscriptionBody, urlBase64ToUint8Array } from './push-subscription';
import { WebPushError, type PushLocale, type WebPushState } from './web-push-types';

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
 *
 * Notification paths/actions live in ./push-notification-path and the
 * subscription encoding in ./push-subscription; both are re-exported here
 * so callers keep one import site.
 */

export { WebPushError, type PushLocale, type WebPushState } from './web-push-types';
export {
  decideNotifyAction,
  notificationActionPath,
  notifyActionIntent,
  pushNotificationActions,
  safeNotificationPath,
  type PushNotificationAction,
} from './push-notification-path';
export {
  subscriptionBody,
  urlBase64ToUint8Array,
  type SubscriptionLike,
} from './push-subscription';

const SERVICE_WORKER_URL = '/push-sw.js';

/** Push needs a secure context (HTTPS, or localhost) plus the three browser APIs. */
export function webPushSupport(): 'ok' | 'unsupported' | 'insecure' {
  if (typeof window === 'undefined') return 'unsupported';
  if (!window.isSecureContext) return 'insecure';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return 'ok';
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

/**
 * Turn outside notifications off: server row first, then the browser, then
 * the worker. The browser subscription and worker are cleared only when
 * the server confirmed the removal (2xx) or reported it already gone
 * (404) — the same rule as mobile. Any other failure keeps both, so the
 * endpoint the server still holds survives for a retry instead of being
 * orphaned under the account with no way to name it again.
 */
export async function disableWebPush(): Promise<void> {
  if (webPushSupport() !== 'ok') return;
  const registration = await existingRegistration();
  const subscription = registration ? await registration.pushManager.getSubscription() : null;
  if (subscription) {
    try {
      await queries.deletePushSubscription(subscription.endpoint);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 404)) throw err;
    }
    await subscription.unsubscribe().catch(() => false);
  }
  await registration?.unregister().catch(() => false);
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
