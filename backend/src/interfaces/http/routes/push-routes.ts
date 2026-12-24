import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import type { PushSubscriptionInput } from '../../../domain/push.js';

const platform = z.string().trim().min(1).max(64).nullable().optional();
const locale = z.enum(['ar', 'en']).optional();
const expirationTime = z.number().int().nonnegative().nullable().optional();
const keys = z
  .object({
    p256dh: z.string().min(1).max(256),
    auth: z.string().min(1).max(256),
  })
  .strict();

/**
 * Clients name the browser channel `web`; storage and dispatch call it
 * `webpush`. Accept both spellings at the edge and normalize once, so the
 * web and mobile clients and the dispatcher can never drift apart.
 */
const registerBody = z.discriminatedUnion('channel', [
  z
    .object({ channel: z.literal('fcm'), token: z.string().min(1).max(4096), platform, locale })
    .strict(),
  z
    .object({
      channel: z.enum(['web', 'webpush']),
      endpoint: z.string().min(1).max(2048),
      keys,
      platform,
      locale,
      expirationTime,
    })
    .strict(),
]);

/** Unregistering needs only the device identity, never its keys again. */
const unregisterBody = z.discriminatedUnion('channel', [
  z.object({ channel: z.literal('fcm'), token: z.string().min(1).max(4096), platform, locale }).strict(),
  z
    .object({
      channel: z.enum(['web', 'webpush']),
      endpoint: z.string().min(1).max(2048),
      keys: keys.optional(),
      platform,
      locale,
      expirationTime,
    })
    .strict(),
]);

type RegisterBody = z.infer<typeof registerBody>;
type UnregisterBody = z.infer<typeof unregisterBody>;

function normalize(body: RegisterBody | UnregisterBody): PushSubscriptionInput {
  if (body.channel === 'fcm') {
    return { channel: 'fcm', token: body.token, platform: body.platform ?? null };
  }
  return {
    channel: 'webpush',
    endpoint: body.endpoint,
    // Fingerprinting and removal use the endpoint alone; keys are required
    // to register (enforced by registerBody) and absent only on removal.
    keys: body.keys ?? { p256dh: '', auth: '' },
    platform: body.platform ?? null,
  };
}

/**
 * Outside-app push registration for the signed-in account's own devices. The device
 * credential in the body is sealed before storage and never echoed back; unregistering
 * finds the row by fingerprint alone.
 */
export function pushRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/push/config', guard, async () => s.push.configView());

  app.put('/push/subscriptions', guard, async (req) => {
    const body = parse(registerBody, req.body);
    return s.push.register(requirePrincipal(req), normalize(body));
  });

  app.delete('/push/subscriptions', guard, async (req) => {
    const body = parse(unregisterBody, req.body);
    return s.push.unregister(requirePrincipal(req), normalize(body));
  });

  app.post('/push/test', guard, async (req) => s.push.sendTest(requirePrincipal(req)));
}
