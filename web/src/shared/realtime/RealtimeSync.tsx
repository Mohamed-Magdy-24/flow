import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { env } from '../../config/env';
import { tokenStore } from '../auth/token-store';

const INVALIDATE_KEYS = ['inbox-count', 'notif-count', 'notifications', 'dm-count', 'dm-list', 'mine-count'];
const wsUrl = () => `${env.apiUrl.replace(/^http/, 'ws')}/ws?token=${encodeURIComponent(tokenStore.getAccess() ?? '')}`;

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

    const connect = () => {
      if (stopped) return;
      if (!tokenStore.getAccess()) return;
      socket = new WebSocket(wsUrl());
      socket.onopen = () => {
        attempts = 0;
      };
      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as { type?: string };
          if (msg.type === 'invalidate') {
            for (const key of INVALIDATE_KEYS) void queryClient.invalidateQueries({ queryKey: [key] });
          }
        } catch {
          // ignore malformed payloads
        }
      };
      socket.onclose = () => {
        socket = null;
        if (stopped) return;
        attempts += 1;
        const delay = Math.min(30_000, 1000 * 2 ** attempts);
        timer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      socket?.close();
    };
  }, [queryClient]);

  return null;
}
