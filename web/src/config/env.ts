const apiUrl = import.meta.env.VITE_API_URL;

if (!apiUrl) throw new Error('VITE_API_URL is not set');

/** The only module that reads build-time environment variables. */
export const env = { apiUrl: apiUrl.replace(/\/$/, '') } as const;
