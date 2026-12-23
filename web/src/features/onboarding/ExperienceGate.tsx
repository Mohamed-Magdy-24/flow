import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { Button } from '../../design-system/components';
import { useAuth } from '../../shared/auth/AuthContext';
import { visibleOnboardingSteps } from './guide-catalog';
import { completeOnboarding, shouldShowOnboarding, type OnboardingProfile } from './onboarding-storage';
import { clearPendingGrant, detectGrant, tutorialEntries, type PendingGrant } from './role-grant';
import { api } from '../../shared/api/client';
import { TourFlow, type TourStep } from './TourFlow';
import './ExperienceGate.css';

/**
 * What meets a person before the desk does, in order:
 *
 * 1. First login: the welcome + setup tour (replayable from the Guide via
 *    `?onboarding=replay`).
 * 2. A role/capability granted since last time: a notice appears, and its
 *    tutorial walks the newly unlocked screens step by step with deep links
 *    (also startable from the Guide via `?roleTutorial=1`).
 *
 * Detection runs whenever the profile refetches, so a grant made while the
 * app is open announces itself without a reload.
 */
export function ExperienceGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { profile, can } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const params = new URLSearchParams(location.search);
  const replay = params.get('onboarding') === 'replay';
  const startRoleTutorial = params.get('roleTutorial') === '1';

  const [onboardingDoneFor, setOnboardingDoneFor] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingGrant | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialIndex, setTutorialIndex] = useState(0);

  const audience = useMemo(
    () => ({ can, integrationsUsable: profile?.integrations?.usable ?? 0 }),
    [can, profile?.integrations?.usable],
  );

  // Grant detection follows the profile; the snapshot/pending bookkeeping is
  // in role-grant.ts. A first-ever profile only sets the baseline.
  useEffect(() => {
    if (!profile) return;
    setPending(detectGrant(profile));
  }, [profile]);

  useEffect(() => {
    if (startRoleTutorial && pending) setTutorialOpen(true);
  }, [startRoleTutorial, pending]);

  if (!profile) return <>{children}</>;

  const showOnboarding =
    (replay || onboardingDoneFor !== profile.id) &&
    shouldShowOnboarding(profile as OnboardingProfile, replay);

  const clearParam = (name: string) => {
    const next = new URLSearchParams(location.search);
    next.delete(name);
    navigate({ pathname: location.pathname, search: next.toString() }, { replace: true });
  };

  const finishOnboarding = () => {
    setOnboardingDoneFor(profile.id);
    void completeOnboarding(profile.id).then(() => queryClient.invalidateQueries({ queryKey: ['me'] }));
    if (replay) clearParam('onboarding');
  };

  if (showOnboarding) {
    const steps: TourStep[] = visibleOnboardingSteps(audience).map((s) => ({
      id: s.id,
      eyebrow: t(s.kind === 'welcome' ? 'onboarding.eyebrowWelcome' : 'onboarding.eyebrowSetup'),
      title: t(`onboarding.step.${s.id}.title`),
      body: t(`onboarding.step.${s.id}.body`),
      ...(s.route ? { route: s.route, actionLabel: t('onboarding.openStep') } : {}),
    }));
    return (
      <TourFlow
        steps={steps}
        stepOfKey="onboarding.stepOf"
        skipLabel={t('onboarding.skip')}
        finishLabel={t('onboarding.finish')}
        onOpen={(route) => {
          // Jumping into a setup screen ends the tour as completed: the
          // person is configuring now, and the Guide can replay it anytime.
          finishOnboarding();
          navigate(route);
        }}
        onDone={finishOnboarding}
      />
    );
  }

  const finishTutorial = () => {
    // Acknowledge on the account so the guide is seen on every device; the
    // local clear makes the notice close at once either way.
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

  const grantedItems = pending
    ? [
        ...pending.roles.map((role) =>
          t('roleTutorial.grantedRole', { role: t(`roles.${role}`, { defaultValue: role }) }),
        ),
        ...pending.capabilities.map((capability) => t('roleTutorial.grantedCapability', { capability })),
      ].join(', ')
    : '';

  const tutorialSteps: TourStep[] = pending
    ? [
        {
          id: 'intro',
          eyebrow: t('roleTutorial.eyebrow'),
          title: t('roleTutorial.intro.title'),
          body: t('roleTutorial.intro.body'),
        },
        ...tutorialEntries(pending, profile.catalog?.capabilities ?? []).map((e) => ({
          id: e.id,
          eyebrow: t('roleTutorial.eyebrow'),
          title: t(`guide.entry.${e.id}.title`),
          body: t(`guide.entry.${e.id}.body`),
          route: e.route,
          actionLabel: t(`guide.entry.${e.id}.action`),
        })),
      ]
    : [];

  return (
    <>
      {pending && !tutorialOpen && (
        <div className="grant-notice" role="status">
          <span className="grant-notice__icon" aria-hidden="true"><Sparkles size={18} /></span>
          <span className="grant-notice__text">
            <strong>{t('roleTutorial.noticeTitle')}</strong>
            <span>{t('roleTutorial.noticeBody', { items: grantedItems })}</span>
          </span>
          <Button size="sm" onClick={() => setTutorialOpen(true)}>{t('roleTutorial.start')}</Button>
          <Button size="sm" variant="ghost" onClick={finishTutorial}>{t('roleTutorial.dismiss')}</Button>
        </div>
      )}
      {children}
      {pending && tutorialOpen && (
        <TourFlow
          steps={tutorialSteps}
          stepOfKey="roleTutorial.stepOf"
          skipLabel={t('roleTutorial.skip')}
          finishLabel={t('roleTutorial.finish')}
          initialIndex={tutorialIndex}
          onIndexChange={setTutorialIndex}
          onOpen={(route) => {
            // Look at the real screen; the notice waits there and the
            // tutorial resumes at this step when restarted.
            setTutorialOpen(false);
            navigate(route);
          }}
          onDone={finishTutorial}
        />
      )}
    </>
  );
}
