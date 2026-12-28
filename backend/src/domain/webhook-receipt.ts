/**
 * What an inbound webhook delivery became, as values: the first delivery of
 * an event is accepted, a repeat of the same event is a duplicate and makes
 * nothing twice. Integration and automation webhooks answer with the same
 * two states, so they name them through this one object.
 */
export const WebhookReceiptStatus = { Accepted: 'accepted', Duplicate: 'duplicate' } as const;
export type WebhookReceiptStatus = (typeof WebhookReceiptStatus)[keyof typeof WebhookReceiptStatus];
