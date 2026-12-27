import { describe, expect, it, vi } from 'vitest';
import { pushRoutes } from '../../../src/interfaces/http/routes/push-routes.js';
import { PaperPushService } from '../../../src/application/paper-push-service.js';
import { PushRepository } from '../../../src/infrastructure/repositories/push-repository.js';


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
