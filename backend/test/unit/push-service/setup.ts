import { vi } from 'vitest';
import { PushService } from '../../../src/application/push-service.js';

export const principal = { id: "u1" } as never;

export const p256dh = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString(
  "base64url",
);

export const auth = Buffer.alloc(16, 2).toString("base64url");

export function make(over: Record<string, unknown> = {}) {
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
