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
  'step_reminder',
  'step_escalated',
] as const;

export type NotificationEvent = (typeof NOTIFICATION_EVENTS)[number];
