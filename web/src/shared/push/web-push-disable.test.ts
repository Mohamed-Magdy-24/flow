import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';

const { deletePushSubscription } = vi.hoisted(() => ({ deletePushSubscription: vi.fn() }));
vi.mock('../api/queries', () => ({ queries: { deletePushSubscription } }));

import { disableWebPush } from './web-push';

const unsubscribe = vi.fn(async () => true);
const unregister = vi.fn(async () => true);
const subscription = { endpoint: 'https://push.example.com/send/abc', unsubscribe };
const registration = {
  active: { scriptURL: 'https://flow.example.com/push-sw.js' },
  installing: null,
  waiting: null,
  pushManager: { getSubscription: async () => subscription },
  unregister,
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
  Object.defineProperty(window, 'PushManager', { value: class {}, configurable: true });
  Object.defineProperty(window, 'Notification', { value: { permission: 'granted' }, configurable: true });
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { getRegistration: async () => registration },
    configurable: true,
  });
});

afterEach(() => {
  Reflect.deleteProperty(window, 'PushManager');
  Reflect.deleteProperty(window, 'Notification');
  Reflect.deleteProperty(navigator, 'serviceWorker');
});

describe('disableWebPush', () => {
  it('clears the browser subscription and worker on a 2xx', async () => {
    deletePushSubscription.mockResolvedValue(undefined);
    await disableWebPush();
    expect(deletePushSubscription).toHaveBeenCalledWith(subscription.endpoint);
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(unregister).toHaveBeenCalledOnce();
  });

  it('clears both when the server reports the row already gone (404)', async () => {
    deletePushSubscription.mockRejectedValue(new ApiError(404, 'not_found'));
    await disableWebPush();
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(unregister).toHaveBeenCalledOnce();
  });

  it('keeps both on a 500 so the endpoint survives for a retry', async () => {
    deletePushSubscription.mockRejectedValue(new ApiError(500, 'internal'));
    await expect(disableWebPush()).rejects.toMatchObject({ status: 500 });
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(unregister).not.toHaveBeenCalled();

    deletePushSubscription.mockResolvedValue(undefined);
    await disableWebPush();
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(unregister).toHaveBeenCalledOnce();
  });

  it('keeps both on a transport failure', async () => {
    deletePushSubscription.mockRejectedValue(new ApiError(0, 'timeout'));
    await expect(disableWebPush()).rejects.toMatchObject({ status: 0 });
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(unregister).not.toHaveBeenCalled();
  });
});
