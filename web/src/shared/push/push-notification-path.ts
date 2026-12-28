/**
 * Where a tapped push notification may go, and which Approve/Return
 * buttons it may offer. Mirrored in public/push-sw.js, which cannot
 * import this module.
 */

const DEFAULT_PATH = '/notifications';

/**
 * A notification may only ever open a path on this origin; anything else
 * falls back to the notifications screen.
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

export type PushNotificationAction = 'approve' | 'return';

/**
 * Approve/Return buttons for a paper-approval push (#36). Only the two known
 * actions on a `paper_approval` payload are honoured, labelled in the
 * payload's locale; tapping a button only opens the paper in the signed-in
 * app, where authority, version and signature are checked — it never
 * decides silently.
 */
export function pushNotificationActions(
  data: unknown,
): { action: PushNotificationAction; title: string }[] {
  if (!data || typeof data !== 'object') return [];
  const record = data as { category?: unknown; actions?: unknown; locale?: unknown };
  if (record.category !== 'paper_approval') return [];
  const offered = typeof record.actions === 'string' ? record.actions.split(',') : [];
  const labels = record.locale === 'ar'
    ? { approve: 'موافقة', return: 'إرجاع' }
    : { approve: 'Approve', return: 'Return' };
  return (['approve', 'return'] as const)
    .filter((action) => offered.includes(action))
    .map((action) => ({ action, title: labels[action] }));
}

/** The paper path a tapped Approve/Return button opens, carrying the intent. */
export function notificationActionPath(path: string, action: unknown, origin: string): string {
  const safe = safeNotificationPath(path, origin);
  if (action !== 'approve' && action !== 'return') return safe;
  const url = new URL(safe, origin);
  url.searchParams.set('notifyAction', action);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The Approve/Return intent a tapped button carried into the app, if any. */
export function notifyActionIntent(params: URLSearchParams): PushNotificationAction | null {
  const action = params.get('notifyAction');
  return action === 'approve' || action === 'return' ? action : null;
}

/**
 * What landing with an intent does (#36): open that decision's confirm
 * dialog when the paper still offers the signed-in person that action, or
 * report it stale — already decided, moved on, or not theirs to decide.
 * The intent alone never decides; the dialog and the server still do.
 */
export function decideNotifyAction(
  intent: PushNotificationAction | null,
  offered: { approve?: boolean; return?: boolean },
): PushNotificationAction | 'stale' | null {
  if (!intent) return null;
  return offered[intent] ? intent : 'stale';
}
