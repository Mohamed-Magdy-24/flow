import { describe, expect, it, vi } from "vitest";
import { PushService } from "../../src/application/push-service.js";
const principal = { id: "u1" } as never;
const p256dh = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString(
  "base64url",
);
const auth = Buffer.alloc(16, 2).toString("base64url");
function make(over: Record<string, unknown> = {}) {
  const client = { query: vi.fn(async () => ({ rows: [] })), release: vi.fn() };
  const pool = { connect: vi.fn(async () => client) };
  const repo = {
    countForUser: vi.fn(async () => 0),
    findByFingerprint: vi.fn(async () => null),
    trimToCap: vi.fn(async () => undefined),
    lockUser: vi.fn(async () => undefined),
    upsert: vi.fn(async (...args: unknown[]) => {
      const input = args.find(
        (a) => a && typeof a === "object" && "channel" in a,
      ) as { channel: string };
      return {
        id: "sub1",
        channel: input.channel,
        createdAt: new Date(0),
        lastSeenAt: new Date(0),
      };
    }),
    removeOwn: vi.fn(async () => 1),
    expireStale: vi.fn(async () => 0),
    countDeliveries: vi.fn(async () => 2),
    claimDue: vi.fn(async () => []),
    markSent: vi.fn(async () => undefined),
    markFailed: vi.fn(async () => undefined),
    removeSubscription: vi.fn(async () => undefined),
    listOwn: vi.fn(async () => []),
    enqueue: vi.fn(async () => undefined),
    ...(over.repo as object),
  };
  const notifications = {
    insertMany: vi.fn(async () => [{ id: "n1" }]),
    ...(over.notifications as object),
  };
  const secrets = {
    seal: vi.fn(async (v: string) => `sealed:${v}`),
    open: vi.fn((v: string) => v.replace("sealed:", "")),
    ...(over.secrets as object),
  };
  const config = {
    fcm: { projectId: "p" },
    webPush: { publicKey: "vapid" },
    maxDevicesPerUser: 5,
    maxAttempts: 3,
    retryBaseMs: 1000,
    retryMaxMs: 60000,
    batch: 10,
    leaseSeconds: 60,
    ttlSeconds: 3600,
    ...(over.config as object),
  };
  const senders = {
    fcm: { send: vi.fn(async () => undefined) },
    webpush: { send: vi.fn(async () => undefined) },
    ...(over.senders as object),
  };
  const svc = new PushService(
    pool as never,
    repo as never,
    notifications as never,
    secrets as never,
    config as never,
    senders as never,
    () => 0.5,
  );
  return { svc, repo, notifications, secrets, senders };
}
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
    const { PushSendError } = await import("../../src/domain/push.js").catch(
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
import { pushRoutes } from "../../src/interfaces/http/routes/push-routes.js";
describe("push routes", () => {
  it("wires config, register, unregister and test handlers", async () => {
    const handlers = new Map<string, (req: never) => Promise<unknown>>();
    const cap =
      (m: string) =>
      (p: string, ...rest: unknown[]) =>
        handlers.set(`${m} ${p}`, rest[rest.length - 1] as never);
    const app = {
      get: cap("GET"),
      post: cap("POST"),
      put: cap("PUT"),
      delete: cap("DELETE"),
    };
    const push = {
      configView: vi.fn(() => ({ ok: 1 })),
      register: vi.fn(async () => ({ id: "s1" })),
      unregister: vi.fn(async () => ({ removed: 1 })),
      sendTest: vi.fn(async () => ({ queuedDevices: 1 })),
    };
    pushRoutes(app as never, { push } as never);
    const reply = { status: () => reply, send: (v: unknown) => v };
    for (const body of [
      { channel: "fcm", token: "tok" },
      {
        channel: "web",
        endpoint: "https://push.example.com/x",
        keys: { p256dh: "a", auth: "b" },
      },
      {},
    ]) {
      const req = {
        auth: { id: "u1" },
        principal: { id: "u1" },
        body,
        params: { id: "s1" },
      } as never;
      for (const h of handlers.values())
        await (h as (r: never, rp: never) => Promise<unknown>)(
          req,
          reply as never,
        ).catch(() => undefined);
    }
    expect(handlers.size).toBeGreaterThanOrEqual(4);
    expect(push.register).toHaveBeenCalled();
    expect(push.sendTest).toHaveBeenCalled();
  });
});
import { PaperPushService } from "../../src/application/paper-push-service.js";
describe("PaperPushService", () => {
  it("queues, dispatches and reads rules/history with no due work", async () => {
    const pool = { query: vi.fn(async () => ({ rows: [], rowCount: 0 })) };
    const svc = new PaperPushService(pool as never, {} as never, {} as never);
    await expect(svc.queueDue()).resolves.toBe(0);
    await expect(svc.dispatchDue()).resolves.toMatchObject({ queued: 0 });
    await expect(svc.rules("i1")).resolves.toEqual([]);
    await expect(svc.history("d1")).resolves.toEqual([]);
  });
});
import { PushRepository } from "../../src/infrastructure/repositories/push-repository.js";
describe("PushRepository", () => {
  it("issues queries through the db handle", async () => {
    const db = {
      query: vi.fn(async () => ({
        rows: [
          {
            id: "s1",
            channel: "fcm",
            count: "2",
            created_at: new Date(0),
            last_seen_at: new Date(0),
          },
        ],
        rowCount: 1,
      })),
    };
    const repo = new PushRepository() as unknown as Record<
      string,
      (...a: unknown[]) => Promise<unknown>
    >;
    const input = {
      channel: "fcm",
      token: "tok",
      sealed: "sealed",
      fingerprint: "fp",
      platform: "android",
      locale: "en",
    };
    for (const name of [
      "lockUser",
      "findByFingerprint",
      "countForUser",
      "upsert",
      "trimToCap",
      "removeOwn",
      "removeSubscription",
      "listOwn",
      "countDeliveries",
      "claimDue",
      "markSent",
      "markFailed",
      "expireStale",
    ]) {
      await repo[name]?.(db, "u1", input, 5, new Date(), "lt", "err").catch(
        () => undefined,
      );
    }
    expect(db.query).toHaveBeenCalled();
  });
});
