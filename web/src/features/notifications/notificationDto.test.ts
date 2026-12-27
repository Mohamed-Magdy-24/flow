import { describe, expect, it } from 'vitest';
import type { NotificationItem } from '../../shared/api/types';
import { notificationDestination, notificationDto } from './notificationDto';

const item = (over: Partial<NotificationItem>): NotificationItem => ({
  id: 'n1', documentId: null, event: 'awaiting_action', payload: {}, readAt: null, createdAt: '2026-12-01T00:00:00Z', ...over,
} as NotificationItem);

describe('notificationDto', () => {
  it('parses payload fields into named strings', () => {
    const dto = notificationDto(item({ payload: { typeCode: 'PR', number: 'PR-1', step: 2, typeCodes: ['PR', 'CDV'] } as NotificationItem['payload'] }));
    expect(dto).toMatchObject({ typeCode: 'PR', number: 'PR-1', step: '2', typeCodes: ['PR', 'CDV'], summary: '' });
  });
  it('routes dm, cycle and document notices', () => {
    expect(notificationDestination(item({ event: 'dm_message', payload: { conversationId: 'c9' } }))).toBe('/inbox?c=c9');
    expect(notificationDestination(item({ event: 'cycle_created' }))).toBe('/settings/document-types');
    expect(notificationDestination(item({ documentId: 'd7' }))).toBe('/documents/d7');
    expect(notificationDestination(item({}))).toBeNull();
  });
});
