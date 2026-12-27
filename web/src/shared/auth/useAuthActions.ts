import type { QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { api } from '../api/client';
import { tokenStore } from './token-store';

/** Signing in, the second factor, registering and signing out: each ends by re-reading /me. */
export function useAuthActions(queryClient: QueryClient) {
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

  return { signIn, verifyTwoFactor, register, signOut };
}
