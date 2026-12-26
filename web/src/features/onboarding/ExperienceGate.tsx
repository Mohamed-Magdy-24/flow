import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../shared/auth/AuthContext';
import { visibleOnboardingSteps } from './guide-catalog';
import { tutorialEntries } from './role-grant';
import { TourStep } from './TourFlow';
import { GrantNotice, OnboardingTour, RoleTutorial } from './ExperienceParts';
import { useExperienceGate } from './useExperienceGate';
import './ExperienceGate.css';

export function ExperienceGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { profile, can } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = useExperienceGate(profile, can, location, navigate);
  if (!profile) return <>{children}</>;
  const onboardingSteps: TourStep[] = visibleOnboardingSteps(state.audience).map((step) => ({
    id: step.id,
    eyebrow: t(step.kind === 'welcome' ? 'onboarding.eyebrowWelcome' : 'onboarding.eyebrowSetup'),
    title: t(`onboarding.step.${step.id}.title`),
    body: t(`onboarding.step.${step.id}.body`),
    ...(step.route ? { route: step.route, actionLabel: t('onboarding.openStep') } : {}),
  }));
  if (state.showOnboarding) {
    return <OnboardingTour steps={onboardingSteps}
      onOpen={(route) => { state.finishOnboarding(); navigate(route); }}
      onDone={state.finishOnboarding} />;
  }
  const grantedItems = state.pending ? [
    ...state.pending.roles.map((role) => t('roleTutorial.grantedRole', { role: t(`roles.${role}`, { defaultValue: role }) })),
    ...state.pending.capabilities.map((capability) => t('roleTutorial.grantedCapability', { capability })),
  ].join(', ') : '';
  const tutorialSteps: TourStep[] = state.pending ? [
    { id: 'intro', eyebrow: t('roleTutorial.eyebrow'), title: t('roleTutorial.intro.title'), body: t('roleTutorial.intro.body') },
    ...tutorialEntries(state.pending, profile.catalog?.capabilities ?? []).map((entry) => ({
      id: entry.id, eyebrow: t('roleTutorial.eyebrow'),
      title: t(`guide.entry.${entry.id}.title`), body: t(`guide.entry.${entry.id}.body`),
      route: entry.route, actionLabel: t(`guide.entry.${entry.id}.action`),
    })),
  ] : [];
  return (
    <>
      {state.pending && !state.tutorialOpen && <GrantNotice items={grantedItems}
        onStart={() => state.setTutorialOpen(true)} onDismiss={state.finishTutorial} />}
      {children}
      {state.pending && state.tutorialOpen && <RoleTutorial
        steps={tutorialSteps} initialIndex={state.tutorialIndex}
        onIndexChange={state.setTutorialIndex}
        onOpen={(route) => { state.setTutorialOpen(false); navigate(route); }}
        onDone={state.finishTutorial} />}
    </>
  );
}
