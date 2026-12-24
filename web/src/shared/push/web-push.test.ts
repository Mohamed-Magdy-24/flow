import { describe, expect, it } from 'vitest';
import { safeNotificationPath, subscriptionBody, urlBase64ToUint8Array, WebPushError } from './web-push';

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
