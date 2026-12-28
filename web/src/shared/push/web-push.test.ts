import { describe, expect, it } from 'vitest';
import {
  decideNotifyAction, notificationActionPath, notifyActionIntent,
  pushNotificationActions, safeNotificationPath,
  subscriptionBody, urlBase64ToUint8Array, WebPushError,
} from './web-push';

const ORIGIN = 'https://flow.example.com';

describe('safeNotificationPath', () => {
  it('keeps same-origin paths, queries and hashes', () => {
    expect(safeNotificationPath('/documents/42?tab=chat#top', ORIGIN)).toBe('/documents/42?tab=chat#top');
    expect(safeNotificationPath(`${ORIGIN}/notifications`, ORIGIN)).toBe('/notifications');
  });

  it('refuses anything that would leave the origin', () => {
    expect(safeNotificationPath('https://evil.example.com/x', ORIGIN)).toBe('/notifications');
    expect(safeNotificationPath('//evil.example.com/x', ORIGIN)).toBe('/notifications');
    expect(safeNotificationPath('javascript:alert(1)', ORIGIN)).toBe('/notifications');
    expect(safeNotificationPath('/\\evil.example.com', ORIGIN)).toBe('/notifications');
    expect(safeNotificationPath('', ORIGIN)).toBe('/notifications');
    expect(safeNotificationPath(undefined, ORIGIN)).toBe('/notifications');
    expect(safeNotificationPath(42, ORIGIN)).toBe('/notifications');
  });
});

describe('pushNotificationActions (#36)', () => {
  it('offers Approve/Return only on a paper-approval payload, in its locale', () => {
    expect(pushNotificationActions({ category: 'paper_approval', actions: 'approve,return', locale: 'en' }))
      .toEqual([{ action: 'approve', title: 'Approve' }, { action: 'return', title: 'Return' }]);
    expect(pushNotificationActions({ category: 'paper_approval', actions: 'approve,return', locale: 'ar' }))
      .toEqual([{ action: 'approve', title: 'موافقة' }, { action: 'return', title: 'إرجاع' }]);
    expect(pushNotificationActions({ category: 'paper_approval', actions: 'approve,delete_everything' }))
      .toEqual([{ action: 'approve', title: 'Approve' }]);
    expect(pushNotificationActions({ category: 'paper_update', actions: 'approve,return' })).toEqual([]);
    expect(pushNotificationActions({ category: 'paper_approval' })).toEqual([]);
    expect(pushNotificationActions('https://evil.example')).toEqual([]);
    expect(pushNotificationActions(undefined)).toEqual([]);
  });

  it('a tapped button opens the paper carrying the intent, never deciding', () => {
    expect(notificationActionPath('/documents/42', 'approve', ORIGIN)).toBe('/documents/42?notifyAction=approve');
    expect(notificationActionPath('/documents/42?tab=chat#top', 'return', ORIGIN))
      .toBe('/documents/42?tab=chat&notifyAction=return#top');
    expect(notificationActionPath('/documents/42', '', ORIGIN)).toBe('/documents/42');
    expect(notificationActionPath('https://evil.example/x', 'approve', ORIGIN))
      .toBe('/notifications?notifyAction=approve');
  });

  it('landing reads the intent and opens the dialog only while it is offered', () => {
    expect(notifyActionIntent(new URLSearchParams('notifyAction=approve'))).toBe('approve');
    expect(notifyActionIntent(new URLSearchParams('notifyAction=return'))).toBe('return');
    expect(notifyActionIntent(new URLSearchParams('notifyAction=delete_everything'))).toBeNull();
    expect(notifyActionIntent(new URLSearchParams(''))).toBeNull();
    expect(decideNotifyAction('approve', { approve: true, return: true })).toBe('approve');
    expect(decideNotifyAction('return', { approve: true, return: true })).toBe('return');
    // Already decided, moved on, or not this person's stage: stale, and
    // nothing is decided by the intent itself.
    expect(decideNotifyAction('approve', { approve: false, return: false })).toBe('stale');
    expect(decideNotifyAction('return', {})).toBe('stale');
    expect(decideNotifyAction(null, { approve: true })).toBeNull();
  });
});

describe('urlBase64ToUint8Array', () => {
  it('decodes unpadded base64url', () => {
    // 0x04 0xfb 0xff in base64url is "BPv_" (the _ replaces /).
    expect([...urlBase64ToUint8Array('BPv_')]).toEqual([0x04, 0xfb, 0xff]);
    expect([...urlBase64ToUint8Array('AQID')]).toEqual([1, 2, 3]);
  });

  it('rejects a key that is not base64url', () => {
    expect(() => urlBase64ToUint8Array('not a key!')).toThrow(WebPushError);
  });
});

describe('subscriptionBody', () => {
  const subscription = {
    endpoint: 'https://push.example.com/send/abc',
    expirationTime: null,
    toJSON: () => ({ keys: { p256dh: 'p-key', auth: 'a-key' } }),
  };

  it('builds the exact registration body', () => {
    expect(subscriptionBody(subscription, 'ar')).toEqual({
      channel: 'web',
      platform: 'web',
      locale: 'ar',
      endpoint: 'https://push.example.com/send/abc',
      keys: { p256dh: 'p-key', auth: 'a-key' },
      expirationTime: null,
    });
  });

  it('refuses a subscription without keys', () => {
    expect(() => subscriptionBody({ ...subscription, toJSON: () => ({}) }, 'en')).toThrow(WebPushError);
  });
});
