import type { FastifyInstance } from 'fastify';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { originAllowed } from '../realtime-origin.js';

/**
 * Realtime channel. The browser first asks for a single-use ticket with its normal Bearer token,
 * then opens the socket with only that ticket in the URL. The access token never appears in a URL.
 * The handshake must come from an allowed web origin when the browser sends one (and, if REALTIME_REQUIRE_ORIGIN is set, must send one).
 */
export function realtimeRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.post('/realtime/ticket', guard, async (req) => s.wsTickets.issue(requirePrincipal(req).id));

  app.get('/ws', { websocket: true }, (socket, req) => {
    const origin = req.headers.origin;
    if (!originAllowed(origin, s.config.corsOrigins, s.config.realtime.requireOrigin)) {
      socket.close(4403, 'forbidden origin');
      return;
    }
    const ticket = (req.query as { ticket?: string }).ticket ?? '';
    const userId = ticket ? s.wsTickets.consume(ticket) : null;
    if (!userId) {
      socket.close(4401, 'unauthorized');
      return;
    }
    if (!s.hub.add(userId, socket)) {
      socket.close(4429, 'too many open connections');
      return;
    }
    socket.on('close', () => s.hub.remove(userId, socket));
    socket.on('error', () => s.hub.remove(userId, socket));
  });
}
