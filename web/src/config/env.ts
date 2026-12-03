const apiUrl = import.meta.env.VITE_API_URL;

if (!apiUrl) throw new Error('VITE_API_URL is not set');

/** The only module that reads build-time environment variables. */
export const env = {
  apiUrl: apiUrl.replace(/\/$/, ''),
  /** React Query stale time for list queries. */
  queryStaleMs: Number(import.meta.env.VITE_QUERY_STALE_MS ?? 15_000),
} as const;
