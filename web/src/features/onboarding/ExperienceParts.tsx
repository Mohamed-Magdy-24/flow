import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../design-system/components';
import { TourFlow, type TourStep } from './TourFlow';

export function OnboardingTour({
  steps, onOpen, onDone,
}: { steps: TourStep[]; onOpen: (route: string) => void; onDone: () => void }) {
  const { t } = useTranslation();
  return (
    <TourFlow steps={steps} stepOfKey="onboarding.stepOf"
      skipLabel={t('onboarding.skip')} finishLabel={t('onboarding.finish')}
      onOpen={onOpen} onDone={onDone} />
  );
}

export function GrantNotice({
  items, onStart, onDismiss,
}: { items: string; onStart: () => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="grant-notice" role="status">
      <span className="grant-notice__icon" aria-hidden="true"><Sparkles size={18} /></span>
      <span className="grant-notice__text">
        <strong>{t('roleTutorial.noticeTitle')}</strong>
        <span>{t('roleTutorial.noticeBody', { items })}</span>
      </span>
      <Button size="sm" onClick={onStart}>{t('roleTutorial.start')}</Button>
      <Button size="sm" variant="ghost" onClick={onDismiss}>{t('roleTutorial.dismiss')}</Button>
    </div>
  );
}

export function RoleTutorial({
  steps, initialIndex, onIndexChange, onOpen, onDone,
}: {
  steps: TourStep[]; initialIndex: number;
  onIndexChange: (index: number) => void;
  onOpen: (route: string) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  return (
    <TourFlow steps={steps} stepOfKey="roleTutorial.stepOf"
      skipLabel={t('roleTutorial.skip')} finishLabel={t('roleTutorial.finish')}
      initialIndex={initialIndex} onIndexChange={onIndexChange}
      onOpen={onOpen} onDone={onDone} />
  );
}
