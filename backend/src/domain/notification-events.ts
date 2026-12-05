/** Every notification event the system can emit; used to validate preference writes. */
export const NOTIFICATION_EVENTS = [
  'awaiting_action',
  'approved',
  'at_purchasing',
  'returned',
  'return_to_relay',
  'paid',
  'purchased',
  'cancelled',
  'chat_message',
  'dm_message',
  'delegation_started',
  'access_granted',
  'access_request_submitted',
  'access_request_approved',
  'access_request_rejected',
  'step_reminder',
  'step_escalated',
  'draft_created_for_you',
  'document_forwarded',
  'document_reassigned',
  'break_glass',
  'announcement',
  'delegation_requested',
  'paper_transferred',
] as const;

export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];
