import { useEffect, useMemo } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../shared/api/client';
import { completeOnboarding, shouldShowOnboarding, type OnboardingProfile } from './onboarding-storage';
import { clearPendingGrant, detectGrant, type PendingGrant } from './role-grant';
import { type Profile } from '../../shared/api/types';
import { type Location, type NavigateFunction } from 'react-router-dom';

interface ExperienceGateView {
  onboardingDoneFor: string | null; pending: PendingGrant | null;
  tutorialOpen: boolean; tutorialIndex: number;
}
const INITIAL_EXPERIENCE_GATE: ExperienceGateView = {
  onboardingDoneFor: null, pending: null, tutorialOpen: false, tutorialIndex: 0,
};

export function useExperienceGate(
  profile: Profile | null,
  can: (action: string) => boolean,
  location: Location,
  navigate: NavigateFunction,
) {
  const queryClient = useQueryClient();
  const params = new URLSearchParams(location.search);
  const replay = params.get('onboarding') === 'replay';
  const startRoleTutorial = params.get('roleTutorial') === '1';
  const { state, setter } = useViewModelState(INITIAL_EXPERIENCE_GATE);
  const { onboardingDoneFor, pending, tutorialOpen, tutorialIndex } = state;
  const setOnboardingDoneFor = setter('onboardingDoneFor'); const setPending = setter('pending');
  const setTutorialOpen = setter('tutorialOpen'); const setTutorialIndex = setter('tutorialIndex');
  const audience = useMemo(() => ({
    can,
    integrationsUsable: profile?.integrations?.usable ?? 0,
  }), [can, profile?.integrations?.usable]);
  useEffect(() => {
    if (profile) setPending(detectGrant(profile));
  }, [profile, setPending]);
  useEffect(() => {
    if (startRoleTutorial && pending) setTutorialOpen(true);
  }, [startRoleTutorial, pending, setTutorialOpen]);
  const clearParam = (name: string) => {
    const next = new URLSearchParams(location.search);
    next.delete(name);
    navigate({ pathname: location.pathname, search: next.toString() }, { replace: true });
  };
  const finishOnboarding = () => {
    if (!profile) return;
    setOnboardingDoneFor(profile.id);
    void completeOnboarding(profile.id).then(() => queryClient.invalidateQueries({ queryKey: ['me'] }));
    if (replay) clearParam('onboarding');
  };
  const finishTutorial = () => {
    if (!profile) return;
    if (pending && pending.roles.length > 0) {
      void api('/me/guides/ack', { method: 'POST', body: { roleCodes: pending.roles } })
        .then(() => queryClient.invalidateQueries({ queryKey: ['me'] }))
        .catch(() => undefined);
    }
    clearPendingGrant(profile.id);
    setPending(null);
    setTutorialOpen(false);
    setTutorialIndex(0);
    if (startRoleTutorial) clearParam('roleTutorial');
  };
  const showOnboarding = Boolean(profile)
    && (replay || onboardingDoneFor !== profile?.id)
    && shouldShowOnboarding(profile as OnboardingProfile, replay);
  return {
    replay, startRoleTutorial, pending, tutorialOpen, tutorialIndex,
    setTutorialOpen, setTutorialIndex, audience, finishOnboarding,
    finishTutorial, clearParam, showOnboarding,
  };
}
