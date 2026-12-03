const ACCESS_KEY = 'flow.access';
// Older builds kept the refresh token in sessionStorage; drop it. The refresh token now lives only in an HttpOnly cookie.
const LEGACY_REFRESH_KEY = 'flow.refresh';

type Listener = () => void;
const listeners = new Set<Listener>();

sessionStorage.removeItem(LEGACY_REFRESH_KEY);

/** Short-lived access token, kept in memory and sessionStorage so a reload keeps the session. */
let access: string | null = sessionStorage.getItem(ACCESS_KEY);

export const tokenStore = {
  getAccess: () => access,
  set(accessToken: string) {
    access = accessToken;
    sessionStorage.setItem(ACCESS_KEY, accessToken);
    listeners.forEach((l) => l());
  },
  clear() {
    access = null;
    sessionStorage.removeItem(ACCESS_KEY);
    listeners.forEach((l) => l());
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
