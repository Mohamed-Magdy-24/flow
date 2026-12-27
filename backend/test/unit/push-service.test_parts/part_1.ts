import { describe, expect, it, vi } from 'vitest';
import { make, principal, p256dh, auth } from './part_0.js';

describe("PushService", () => {
it("configView reports configured channels", () => {
    expect(make().svc.configView()).toMatchObject({
      fcmConfigured: true,
      webPushConfigured: true,
      webPushPublicKey: "vapid",
      maxDevicesPerUser: 5,
    });
    expect(
      make({ config: { fcm: null, webPush: null } }).svc.configView(),
    ).toMatchObject({ fcmConfigured: false, webPushPublicKey: null });
  });
it("registers fcm and webpush devices sealed", async () => {
    const { svc, repo } = make();
    await expect(
      svc.register(principal, { channel: "fcm", token: "tok" } as never),
    ).resolves.toMatchObject({ channel: "fcm" });
    await expect(
      svc.register(principal, {
        channel: "webpush",
        endpoint: "https://push.example.com/x",
        keys: { p256dh, auth },
      } as never),
    ).resolves.toMatchObject({ channel: "webpush" });
    expect(repo.upsert).toHaveBeenCalledTimes(2);
  });
it("rejects unconfigured channel and invalid inputs", async () => {
    await expect(
      make({ config: { fcm: null } }).svc.register(principal, {
        channel: "fcm",
        token: "t",
      } as never),
    ).rejects.toThrow();
    await expect(
      make().svc.register(principal, { channel: "fcm", token: "a b" } as never),
    ).rejects.toThrow();
    await expect(
      make().svc.register(principal, {
        channel: "webpush",
        endpoint: "http://127.0.0.1/x",
        keys: { p256dh, auth },
      } as never),
    ).rejects.toThrow();
    await expect(
      make().svc.register(principal, {
        channel: "webpush",
        endpoint: "https://push.example.com/x",
        keys: { p256dh: "AA", auth },
      } as never),
    ).rejects.toThrow();
  });
it("unregisters", async () => {
    await expect(
      make().svc.unregister(principal, "sub1" as never),
    ).resolves.toBeDefined();
  });
it("sendTest queues a test notification", async () => {
    const m = make();
    await expect(m.svc.sendTest(principal)).resolves.toEqual({
      notificationId: "n1",
      queuedDevices: 2,
    });
  });
it("dispatchDue delivers, prunes gone, and reschedules failures", async () => {
    const base = {
      leaseToken: "lt",
      notificationId: "n1",
      documentId: null,
      event: "announcement",
      locale: "en",
      payload: { title: "Flow", body: "hi" },
      attempts: 1,
    };
    const repo = {
      claimDue: vi.fn(async () => [
        {
          ...base,
          deliveryId: "d1",
          subscriptionId: "s1",
          channel: "fcm",
          sealed: 'sealed:{"channel":"fcm","token":"tok"}',
        },
        {
          ...base,
          deliveryId: "d2",
          subscriptionId: "s2",
          channel: "fcm",
          sealed: 'sealed:{"channel":"fcm","token":"tok2"}',
        },
        {
          ...base,
          deliveryId: "d3",
          subscriptionId: "s3",
          channel: "webpush",
          sealed:
            'sealed:{"channel":"webpush","endpoint":"https://push.example.com/x","keys":{"p256dh":"a","auth":"b"}}',
        },
      ]),
    };
    let n = 0;
    const { PushSendError } = await import("../../../src/domain/push.js").catch(
      () => ({ PushSendError: Error }),
    );
    const senders = {
      fcm: {
        send: vi.fn(async () => {
          if (++n > 1) throw new PushSendError("gone", false, true);
        }),
      },
      webpush: {
        send: vi.fn(async () => {
          throw new PushSendError("boom", true);
        }),
      },
    };
    const m = make({ repo, senders });
    await m.svc.dispatchDue();
    expect(m.repo.markSent).toHaveBeenCalled();
    expect(m.repo.removeSubscription).toHaveBeenCalled();
    expect(m.repo.markFailed).toHaveBeenCalled();
  });
it("dispatchDue handles reveal failure", async () => {
    const base = {
      leaseToken: "lt",
      notificationId: "n1",
      documentId: null,
      event: "announcement",
      locale: "ar",
      payload: { title: "Flow", body: "hi" },
      attempts: 99,
      channel: "fcm",
      sealed: 'sealed:{"channel":"fcm","token":"tok"}',
    };
    const repo = {
      claimDue: vi.fn(async () => [
        { ...base, deliveryId: "d1", subscriptionId: "s1" },
      ]),
    };
    const secrets = {
      open: vi.fn(() => {
        throw new Error("bad seal");
      }),
    };
    const m = make({ repo, secrets });
    await m.svc.dispatchDue();
    expect(m.repo.markFailed).toHaveBeenCalled();
  });
});
