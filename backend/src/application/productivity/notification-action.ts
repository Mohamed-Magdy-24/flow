import type { Principal } from '../../domain/authorization.js';
import { conflict, invalid } from '../../shared/errors.js';

/**
 * Approve / return straight from a notification. The action runs through the
 * same lifecycle service as the paper screen, so stage authority, quorum,
 * signature and version checks are identical; the notification only carries
 * which paper, never any authority of its own.
 */
export type NotificationAction = 'approve' | 'return';

export interface ActionableNotification {
  id: string;
  documentId: string | null;
  event: string;
  payload: { [key: string]: unknown };
}

const ACTIONABLE_EVENTS = new Set(['awaiting_action', 'step_reminder', 'step_escalated', 'document_forwarded', 'document_reassigned']);

/** Actions a client may render on this notification (push buttons, inbox row, web banner). */
export function notificationActions(n: Pick<ActionableNotification, 'documentId' | 'event'>): NotificationAction[] {
  return n.documentId && ACTIONABLE_EVENTS.has(n.event) ? ['approve', 'return'] : [];
}

/** Push payload fragment: action buttons + the deep link the tap opens. */
export function pushActionPayload(n: ActionableNotification): { [key: string]: unknown } {
  const actions = notificationActions(n);
  return {
    notificationId: n.id,
    documentId: n.documentId,
    category: actions.length ? 'paper_approval' : 'paper_update',
    actions: actions.map((action) => ({ id: action, title: action === 'approve' ? 'Approve' : 'Return' })),
    deepLink: n.documentId ? `/documents/${n.documentId}` : '/notifications',
  };
}

export interface NotificationActionDeps {
  approve: (p: Principal, documentId: string, version: number) => Promise<boolean>;
  returnDocument: (p: Principal, documentId: string, version: number, comment: string) => Promise<boolean>;
  markRead: (userId: string, notificationId: string) => Promise<boolean>;
}

export async function actOnNotification(
  deps: NotificationActionDeps,
  principal: Principal,
  notification: ActionableNotification,
  action: NotificationAction,
  version: number,
  comment?: string,
): Promise<{ documentId: string; action: NotificationAction }> {
  if (!notification.documentId) throw conflict('This notification is not about a paper, so there is nothing to approve');
  if (!notificationActions(notification).includes(action)) {
    throw conflict('This notification does not offer that action; open the paper to decide');
  }
  if (!Number.isInteger(version) || version < 1) throw invalid('Reload the paper before deciding', { version: 'required' });
  if (action === 'approve') await deps.approve(principal, notification.documentId, version);
  else {
    const reason = comment?.trim();
    if (!reason) throw invalid('Say why the paper is being returned', { comment: 'required' });
    await deps.returnDocument(principal, notification.documentId, version, reason.slice(0, 1000));
  }
  await deps.markRead(principal.id, notification.id);
  return { documentId: notification.documentId, action };
}
