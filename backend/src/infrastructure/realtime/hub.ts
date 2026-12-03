import type { WebSocket } from 'ws';

/** In-process map of open realtime connections, keyed by user id. */
export class RealtimeHub {
  private readonly sockets = new Map<string, Set<WebSocket>>();

  add(userId: string, ws: WebSocket): void {
    let set = this.sockets.get(userId);
    if (!set) {
      set = new Set();
      this.sockets.set(userId, set);
    }
    set.add(ws);
  }

  remove(userId: string, ws: WebSocket): void {
    const set = this.sockets.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) this.sockets.delete(userId);
  }

  publish(userIds: string[], message: Record<string, unknown>): void {
    const data = JSON.stringify(message);
    for (const id of userIds) {
      for (const ws of this.sockets.get(id) ?? []) {
        try {
          ws.send(data);
        } catch {
          // a dead socket is cleaned up by its close handler
        }
      }
    }
  }

  get connectionCount(): number {
    let n = 0;
    for (const set of this.sockets.values()) n += set.size;
    return n;
  }
}
