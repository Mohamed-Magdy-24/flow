import type { WebSocket } from 'ws';

export type HubLimits = {
  /** Most open sockets one user may hold; a further connection is refused. */
  socketsPerUser: number;
};

/**
 * In-process map of open realtime connections, keyed by user id. Each socket is pinged on a
 * heartbeat; one that did not answer the previous ping is closed, so dead connections are
 * removed even when no error event ever arrives.
 */
export class RealtimeHub {
  private readonly sockets = new Map<string, Set<WebSocket>>();
  private readonly answered = new WeakSet<WebSocket>();
  /** False while the database listener is down, so live updates are not arriving (shown by /ready). */
  listenerConnected = false;

  constructor(private readonly limits: HubLimits) {
    if (!Number.isInteger(limits.socketsPerUser) || limits.socketsPerUser < 1) throw new Error('socketsPerUser must be a whole number of 1 or more');
  }

  /** Registers a socket. Returns false (and registers nothing) when the user is at the per-user limit. */
  add(userId: string, ws: WebSocket): boolean {
    let set = this.sockets.get(userId);
    if (set && set.size >= this.limits.socketsPerUser) return false;
    if (!set) {
      set = new Set();
      this.sockets.set(userId, set);
    }
    set.add(ws);
    this.answered.add(ws);
    ws.on('pong', () => this.answered.add(ws));
    return true;
  }

  remove(userId: string, ws: WebSocket): void {
    const set = this.sockets.get(userId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) this.sockets.delete(userId);
  }

  publish(userIds: string[], message: {[key: string]: unknown}): void {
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

  /** Sends a message to every connected user. Used after a listener gap, when individual pings were lost. */
  publishAll(message: {[key: string]: unknown}): void {
    this.publish([...this.sockets.keys()], message);
  }

  /** Pings every socket once. A socket that never answered the previous ping is terminated and removed. */
  heartbeat(): void {
    for (const [userId, set] of this.sockets) {
      for (const ws of set) {
        if (!this.answered.has(ws)) {
          set.delete(ws);
          try {
            ws.terminate();
          } catch {
            // already gone
          }
          continue;
        }
        this.answered.delete(ws);
        try {
          ws.ping();
        } catch {
          // a closing socket is cleaned up by its close handler
        }
      }
      if (set.size === 0) this.sockets.delete(userId);
    }
  }

  get connectionCount(): number {
    let n = 0;
    for (const set of this.sockets.values()) n += set.size;
    return n;
  }
}
