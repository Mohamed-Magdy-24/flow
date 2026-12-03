const ACCESS_KEY = 'flow.access';
const REFRESH_KEY = 'flow.refresh';

type Listener = () => void;
const listeners = new Set<Listener>();

/** Access token lives in memory plus sessionStorage; both are cleared on sign out or failed refresh. */
let access: string | null = sessionStorage.getItem(ACCESS_KEY);

export const tokenStore = {
  getAccess: () => access,
  getRefresh: () => sessionStorage.getItem(REFRESH_KEY),
  set(accessToken: string, refreshToken: string) {
    access = accessToken;
    sessionStorage.setItem(ACCESS_KEY, accessToken);
    sessionStorage.setItem(REFRESH_KEY, refreshToken);
    listeners.forEach((l) => l());
  },
  clear() {
    access = null;
    sessionStorage.removeItem(ACCESS_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
    listeners.forEach((l) => l());
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
