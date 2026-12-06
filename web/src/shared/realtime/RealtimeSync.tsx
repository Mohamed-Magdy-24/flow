import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { env } from '../../config/env';
import { tokenStore } from '../auth/token-store';
import { api } from '../api/client';

const INVALIDATE_KEYS = ['inbox-count', 'notif-count', 'notifications', 'dm-count', 'dm-list', 'mine-count', 'me', 'access-requests', 'access-requests-mine'];
const wsBase = () => env.apiUrl.replace(/^http/, 'ws');

/**
 * Keeps the inbox and notification surfaces live: the API pings every notified
 * user over WebSocket, and each ping invalidates the badge/list query keys.
 * Reconnects with backoff up to 30s; a fresh access token is read per attempt.
 */
export function RealtimeSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let socket: WebSocket | null = null;
    let stopped = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    // Pings sent while the socket was down are lost, so after any reopen every live list is refetched.
    let openedBefore = false;

    const invalidateAll = () => {
      for (const key of INVALIDATE_KEYS) void queryClient.invalidateQueries({ queryKey: [key] });
    };

    const scheduleRetry = () => {
      if (stopped) return;
      attempts += 1;
      const delay = Math.min(30_000, 1000 * 2 ** attempts);
      timer = setTimeout(connect, delay);
    };

    const connect = async () => {
      if (stopped) return;
      if (!tokenStore.getAccess()) return;
      // The access token stays in the Authorization header; the socket only gets a single-use ticket.
      let ticket: string;
      try {
        ticket = (await api<{ ticket: string }>('/realtime/ticket', { method: 'POST' })).ticket;
      } catch {
        scheduleRetry();
        return;
      }
      if (stopped) return;
      socket = new WebSocket(`${wsBase()}/ws?ticket=${encodeURIComponent(ticket)}`);
      socket.onopen = () => {
        attempts = 0;
        if (openedBefore) invalidateAll();
        openedBefore = true;
      };
      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as { type?: string };
          if (msg.type === 'invalidate') invalidateAll();
        } catch {
          // ignore malformed payloads
        }
      };
      socket.onclose = () => {
        socket = null;
        scheduleRetry();
      };
    };

    void connect();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      socket?.close();
    };
  }, [queryClient]);

  return null;
}
