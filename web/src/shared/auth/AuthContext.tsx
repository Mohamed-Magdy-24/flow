import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { api } from '../api/client';
import type { Profile } from '../api/types';
import { applyLanguage } from '../../i18n';
import { tokenStore } from './token-store';

const ACTIVE_SITE_KEY = 'flow.activeSite';
export const ALL_SITES = 'ALL';

interface AuthValue {
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  hasRole: (role: string) => boolean;
  /** True when the user holds a role the API maps to this site action. */
  can: (action: string) => boolean;
  activeSite: string;
  setActiveSite: (id: string) => void;
  canSeeAllSites: boolean;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.getAccess);
  const profileQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => api<Profile>('/me'),
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
  });
  const profile = token ? (profileQuery.data ?? null) : null;
  const [activeSite, setActive] = useState<string>(() => localStorage.getItem(ACTIVE_SITE_KEY) ?? ALL_SITES);

  useEffect(() => {
    if (!profile) return;
    applyLanguage(profile.locale);
    const allowed = new Set(profile.sites.map((s) => s.id));
    const privileged = profile.roles.includes('cfo') || profile.roles.includes('gm');
    if (activeSite !== ALL_SITES && !allowed.has(activeSite) && !privileged) setActive(ALL_SITES);
  }, [profile, activeSite]);

  const setActiveSite = useCallback(
    (id: string) => {
      localStorage.setItem(ACTIVE_SITE_KEY, id);
      setActive(id);
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const session = await api<{ accessToken: string }>('/auth/login', { method: 'POST', body: { email, password }, anonymous: true, withCookies: true });
      tokenStore.set(session.accessToken);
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
      signIn,
      signOut,
      hasRole: (role) => profile?.roles.includes(role) ?? false,
      can: (action) => (profile?.roles ?? []).some((r) => profile?.actions?.[action]?.includes(r) ?? false),
      activeSite,
      setActiveSite,
      canSeeAllSites: (profile?.roles.includes('cfo') || profile?.roles.includes('gm') || (profile?.sites.length ?? 0) > 1) ?? false,
    }),
    [profile, token, profileQuery.isLoading, signIn, signOut, activeSite, setActiveSite],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
