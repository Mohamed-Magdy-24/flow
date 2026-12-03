import type { FastifyInstance } from 'fastify';
import type { Services } from '../context.js';

/**
 * Realtime channel. Browsers cannot set Authorization on WebSocket handshakes,
 * so the access token travels as a query parameter; it is verified the same way.
 */
export function realtimeRoutes(app: FastifyInstance, s: Services): void {
  app.get('/ws', { websocket: true }, (socket, req) => {
    const token = (req.query as { token?: string }).token ?? '';
    s.tokens
      .verifyAccess(token)
      .then((claims) => {
        s.hub.add(claims.userId, socket);
        socket.on('close', () => s.hub.remove(claims.userId, socket));
        socket.on('error', () => s.hub.remove(claims.userId, socket));
      })
      .catch(() => socket.close(4401, 'unauthorized'));
  });
}
