import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import type { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { can } from '../../../domain/capabilities.js';
import { forbiddenBecause } from '../../../shared/errors.js';
import { runAsSystem } from '../../../shared/tenant-context.js';
import { whatsAppConfigFromEnv } from '../../../application/productivity/whatsapp.js';
import {
  WhatsAppDeliveries, parseWhatsAppReceipts, whatsAppSignatureValid, whatsAppVerifyTokenValid,
} from '../../../application/productivity/whatsapp-deliveries.js';
import { ipRateLimitKey } from '../rate-limit-key.js';

const verifyQuery = z.object({
  'hub.mode': z.string().max(32).optional(),
  'hub.verify_token': z.string().max(256).optional(),
  'hub.challenge': z.string().max(256).optional(),
}).passthrough();

/**
 * WhatsApp delivery receipts (#63). Meta calls the webhook with no Flow
 * session: the verify token proves the subscription handshake and the
 * app-secret HMAC over the raw body proves each receipt — unsigned or
 * unconfigured calls are refused, never applied. The recent-deliveries
 * list is for announcement senders, the people who can send as the
 * company number; recipients stay masked.
 */
export function whatsAppDeliveryRoutes(
  app: FastifyInstance,
  s: Services,
  guard: { preHandler: ReturnType<typeof authenticate> },
): void {
  const deliveries = new WhatsAppDeliveries(s.pool);

  app.get('/productivity/whatsapp/deliveries', guard, async (req) => {
    const p = requirePrincipal(req);
    if (!can(p, 'communication.announce')) {
      throw forbiddenBecause('cannot_view_delivery', 'Delivery status is for announcement senders');
    }
    return { items: await deliveries.list() };
  });

  // Encapsulated so the raw-body JSON parser applies to this route only:
  // the HMAC is over the exact bytes Meta sent, not a re-serialisation.
  void app.register(async (instance) => {
    instance.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, body, done) => {
      done(null, body);
    });

    instance.get('/productivity/whatsapp/webhook', {
      config: { rateLimit: { max: 60, timeWindow: '1 minute', keyGenerator: ipRateLimitKey } },
    }, async (req, reply) => {
      const q = parse(verifyQuery, req.query);
      const config = whatsAppConfigFromEnv(process.env);
      if (q['hub.mode'] !== 'subscribe' || !q['hub.challenge']
        || !whatsAppVerifyTokenValid(config.webhookVerifyToken ?? '', q['hub.verify_token'])) {
        return reply.status(403).send({ error: 'webhook verification refused' });
      }
      return reply.type('text/plain').send(q['hub.challenge']);
    });

    instance.post('/productivity/whatsapp/webhook', {
      bodyLimit: 262_144,
      config: { rateLimit: { max: 240, timeWindow: '1 minute', keyGenerator: ipRateLimitKey } },
    }, async (req, reply) => {
      const config = whatsAppConfigFromEnv(process.env);
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const signature = req.headers['x-hub-signature-256'];
      if (!whatsAppSignatureValid(config.appSecret ?? '', raw, typeof signature === 'string' ? signature : undefined)) {
        return reply.status(403).send({ error: 'webhook signature refused' });
      }
      let body: unknown = null;
      try { body = JSON.parse(raw.toString('utf8')) as unknown; } catch { body = null; }
      const receipts = parseWhatsAppReceipts(body);
      // Named system caller: the HMAC is the credential; there is no principal.
      const applied = receipts.length ? await runAsSystem(() => deliveries.applyReceipts(receipts)) : 0;
      return reply.status(200).send({ received: receipts.length, applied });
    });
  });
}
