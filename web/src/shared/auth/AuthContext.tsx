import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { api, refreshSession } from '../api/client';
import type { Profile } from '../api/types';
import { applyLanguage } from '../../i18n';
import { tokenStore } from './token-store';

const ACTIVE_SITE_KEY = 'flow.activeSite';
export const ALL_SITES = 'ALL';

interface AuthValue {
  profile: Profile | null;
  loading: boolean;
  /** True while a page load tries to restore the session from the refresh cookie. */
  restoring: boolean;
  /** Resolves with a challenge token when the account still owes a second-factor code, else null. */
  signIn: (email: string, password: string, rememberMe: boolean) => Promise<string | null>;
  verifyTwoFactor: (challengeToken: string, code: string, rememberMe: boolean) => Promise<void>;
  register: (fullName: string, email: string, password: string, departmentId: string, jobTitle: string, locale: 'en' | 'ar', extras?: { roleCode?: string; siteId?: string; activationCode?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  hasRole: (role: string) => boolean;
  /** True when the user holds a role the API maps to this site action. */
  can: (action: string) => boolean;
  /** Changes the reader's language and remembers it on the account. */
  setLanguage: (lng: 'en' | 'ar') => void;
  activeSite: string;
  setActiveSite: (id: string) => void;
  canSeeAllSites: boolean;
}

/**
 * The screen asks the same authority the request path asks: the server's answer for this action,
 * which is the rules. There is deliberately no fallback to the role list - a second authority that
 * only speaks when the first is silent is wrong quietly, and only on the screens where the API
 * failed. When the server cannot answer, the control is not offered.
 */
function holdsAction(profile: Profile | null, action: string): boolean {
  return profile?.effective?.[action] === true;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.getAccess);
  const profileQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => api<Profile>('/me'),
    enabled: Boolean(token),
    // Short stale time plus a poll so a grant or revoke shows up in the menus and buttons within a minute, no sign-out needed.
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const profile = token ? (profileQuery.data ?? null) : null;
  const [activeSite, setActive] = useState<string>(() => localStorage.getItem(ACTIVE_SITE_KEY) ?? ALL_SITES);
  // A language chosen on this screen is not undone by a profile refetch that raced the save.
  const languageChosen = useRef(false);
  // Access tokens are memory-only, so a fresh page load starts by trading the refresh cookie for one.
  const [restoring, setRestoring] = useState(() => !tokenStore.getAccess());

  useEffect(() => {
    if (!restoring) return;
    let cancelled = false;
    void refreshSession().finally(() => {
      if (!cancelled) setRestoring(false);
    });
    return () => {
      cancelled = true;
    };
  }, [restoring]);

  // The account's look follows it everywhere it signs in: the appearance and the accent are two
  // separate choices, and every screen reads the same tokens either way.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = profile?.theme ?? 'light';
    root.dataset.accent = profile?.accent ?? 'steel';
  }, [profile]);

  useEffect(() => {
    if (!profile || languageChosen.current) return;
    applyLanguage(profile.locale);
    const allowed = new Set(profile.sites.map((s) => s.id));
    if (activeSite !== ALL_SITES && !allowed.has(activeSite) && !holdsAction(profile, 'allSites')) setActive(ALL_SITES);
  }, [profile, activeSite]);

  const setLanguage = useCallback((lng: 'en' | 'ar') => {
    languageChosen.current = true;
    applyLanguage(lng);
    // The account keeps it too, so the next sign-in starts in the same language. If this save fails the
    // screen stays in the language the person chose rather than flipping back under them.
    void api('/me', { method: 'PATCH', body: { locale: lng } }).catch(() => undefined);
  }, []);

  const setActiveSite = useCallback(
    (id: string) => {
      localStorage.setItem(ACTIVE_SITE_KEY, id);
      setActive(id);
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const signIn = useCallback(
    async (email: string, password: string, rememberMe: boolean): Promise<string | null> => {
      const session = await api<{ accessToken?: string; twoFactorRequired?: boolean; challengeToken?: string }>('/auth/login', { method: 'POST', body: { email, password, rememberMe }, anonymous: true, withCookies: true });
      // The password was right and a code is still owed: nothing is signed in yet.
      if (session.twoFactorRequired && session.challengeToken) return session.challengeToken;
      if (session.accessToken) tokenStore.set(session.accessToken);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      return null;
    },
    [queryClient],
  );

  const verifyTwoFactor = useCallback(
    async (challengeToken: string, code: string, rememberMe: boolean) => {
      const session = await api<{ accessToken: string }>('/auth/login/totp', { method: 'POST', body: { challengeToken, code, rememberMe }, anonymous: true, withCookies: true });
      tokenStore.set(session.accessToken);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    [queryClient],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string, departmentId: string, jobTitle: string, locale: 'en' | 'ar', extras?: { roleCode?: string; siteId?: string; activationCode?: string }) => {
      const session = await api<{ accessToken: string | null }>('/auth/register', { method: 'POST', body: { fullName, email, password, ...(departmentId ? { departmentId } : {}), jobTitle, locale, ...extras }, anonymous: true, withCookies: true });
      // A null token means the email already has an account: nothing is signed in.
      if (session.accessToken) tokenStore.set(session.accessToken);
      else tokenStore.clear();
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST', anonymous: true, withCookies: true }).catch(() => undefined);
    tokenStore.clear();
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthValue>(
    () => ({
      profile,
      loading: Boolean(token) && profileQuery.isLoading,
      restoring,
      signIn,
      verifyTwoFactor,
      register,
      signOut,
      hasRole: (role) => profile?.roles.includes(role) ?? false,
      can: (action) => holdsAction(profile, action),
      setLanguage,
      activeSite,
      setActiveSite,
      canSeeAllSites: holdsAction(profile, 'allSites') || (profile?.sites.length ?? 0) > 1,
    }),
    [profile, token, profileQuery.isLoading, restoring, signIn, verifyTwoFactor, register, signOut, activeSite, setActiveSite, setLanguage],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
