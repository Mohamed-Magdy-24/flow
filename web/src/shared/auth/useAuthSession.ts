import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { useViewModelState } from '../hooks/useViewModelState';
import { refreshSession } from '../api/client';
import { queries } from '../api/queries';
import type { Profile } from '../api/types';
import { applyLanguage } from '../../i18n';
import { holdsAction } from './auth-action';
import { tokenStore } from './token-store';
import { applyThemeMorph } from './theme-morph';

/** Access tokens are memory-only, so a fresh page load starts by trading the refresh cookie for one. */
export function useSessionRestore(): boolean {
  const { state, setter } = useViewModelState(() => ({ restoring: !tokenStore.getAccess() }));
  const { restoring } = state; const setRestoring = setter('restoring');

  useEffect(() => {
    if (!restoring) return;
    let cancelled = false;
    void refreshSession().finally(() => {
      if (!cancelled) setRestoring(false);
    });
    return () => {
      cancelled = true;
    };
  }, [restoring, setRestoring]);

  return restoring;
}

/**
 * The account's look and language follow it everywhere it signs in, and a factory the account
 * can no longer reach stops being the active one. A language chosen on this screen is not
 * undone by a profile refetch that raced the save.
 */
export function useAuthPreferences(
  profile: Profile | null,
  activeSite: string,
  allSites: string,
  setActive: Dispatch<SetStateAction<string>>,
) {
  const languageChosen = useRef(false);

  // The appearance and the accent are two separate choices, and every screen reads the same
  // tokens either way.
  useEffect(() => {
    // A changed appearance/accent morphs; the first apply is instant.
    applyThemeMorph(document.documentElement, profile?.theme ?? 'light', profile?.accent ?? 'steel');
  }, [profile]);

  useEffect(() => {
    if (!profile || languageChosen.current) return;
    applyLanguage(profile.locale);
    const allowed = new Set(profile.sites.map((s) => s.id));
    if (activeSite !== allSites && !allowed.has(activeSite) && !holdsAction(profile, 'allSites')) setActive(allSites);
  }, [profile, activeSite, allSites, setActive]);

  const setLanguage = useCallback((lng: 'en' | 'ar') => {
    languageChosen.current = true;
    applyLanguage(lng);
    // The account keeps it too, so the next sign-in starts in the same language. If this save fails the
    // screen stays in the language the person chose rather than flipping back under them.
    void queries.updateMe({ locale: lng }).catch(() => undefined);
  }, []);

  return { setLanguage };
}
