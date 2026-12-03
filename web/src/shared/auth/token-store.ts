// Older builds kept tokens in sessionStorage. Remove them so no secret is left on disk.
sessionStorage.removeItem('flow.access');
sessionStorage.removeItem('flow.refresh');

type Listener = () => void;
const listeners = new Set<Listener>();

/**
 * Short-lived access token, kept in memory only. After a reload the session is restored
 * from the HttpOnly refresh cookie (see restoreSession in the API client).
 */
let access: string | null = null;

export const tokenStore = {
  getAccess: () => access,
  set(accessToken: string) {
    access = accessToken;
    listeners.forEach((l) => l());
  },
  clear() {
    access = null;
    listeners.forEach((l) => l());
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
