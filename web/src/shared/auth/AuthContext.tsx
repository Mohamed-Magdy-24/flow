import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../hooks/useViewModelState';
import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { queries } from '../api/queries';
import type { Profile } from '../api/types';
import { holdsAction } from './auth-action';
import { tokenStore } from './token-store';
import { useAuthActions } from './useAuthActions';
import { useAuthPreferences, useSessionRestore } from './useAuthSession';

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

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.getAccess);
  const profileQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => queries.me(),
    enabled: Boolean(token),
    // Short stale time plus a poll so a grant or revoke shows up in the menus and buttons within a minute, no sign-out needed.
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const profile = token ? (profileQuery.data ?? null) : null;
  const { state, setter } = useViewModelState(() => ({ activeSite: localStorage.getItem(ACTIVE_SITE_KEY) ?? ALL_SITES }));
  const { activeSite } = state; const setActive = setter('activeSite');
  const restoring = useSessionRestore();
  const { setLanguage } = useAuthPreferences(profile, activeSite, ALL_SITES, setActive);
  const { signIn, verifyTwoFactor, register, signOut } = useAuthActions(queryClient);

  const setActiveSite = useCallback(
    (id: string) => {
      localStorage.setItem(ACTIVE_SITE_KEY, id);
      setActive(id);
      void queryClient.invalidateQueries();
    },
    [queryClient, setActive],
  );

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

export function useOptionalAuth(): AuthValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
