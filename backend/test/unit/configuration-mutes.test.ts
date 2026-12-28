import { describe, expect, it } from 'vitest';
import {
  configNotificationMute, notificationMuteKey, UNMUTEABLE_BY_FILE,
} from '../../src/domain/configuration-operations.js';
import { NOTIFICATION_EVENTS } from '../../src/domain/notification-events.js';

describe('notification mutes in the configuration file (#59)', () => {
  it('accepts a known event for a named account, nothing else', () => {
    expect(configNotificationMute.parse({ email: 'A@Example.com', event: 'chat_message' }))
      .toEqual({ email: 'a@example.com', event: 'chat_message' });
    expect(configNotificationMute.safeParse({ email: 'a@example.com', event: 'not_an_event' }).success)
      .toBe(false);
    expect(configNotificationMute.safeParse({ email: 'a@example.com', event: 'chat_message', userId: 'x' }).success)
      .toBe(false);
    expect(notificationMuteKey({ email: 'a@example.com', event: 'announcement' }))
      .toBe('a@example.com:announcement');
  });

  it('never lets a file mute the authority-guarding events', () => {
    for (const event of [
      'awaiting_action', 'step_escalated', 'break_glass', 'access_granted',
      'access_request_submitted', 'privilege_change_submitted',
    ] as const) {
      expect(UNMUTEABLE_BY_FILE.has(event), event).toBe(true);
    }
    // Ordinary preference events still travel.
    for (const event of ['chat_message', 'announcement', 'approved', 'followed_paper_update'] as const) {
      expect(UNMUTEABLE_BY_FILE.has(event), event).toBe(false);
    }
    // Every excluded name is a real event, so a rename cannot
    // silently reopen the hole.
    for (const event of UNMUTEABLE_BY_FILE) {
      expect(NOTIFICATION_EVENTS).toContain(event);
    }
  });
});
