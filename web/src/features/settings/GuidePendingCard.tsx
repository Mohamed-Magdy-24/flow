import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { Card } from '../../design-system/components';

/**
 * "New for you": a grant that landed while the person was away, with the button that starts the
 * walk over what it unlocked. Inside the Guide, on this page (his section 6).
 */
export function GuidePendingCard({ onStart }: { onStart: () => void }) {
  const { t } = useTranslation();
  return (
    <Card className="guide__new">
      <span className="guide__new-icon" aria-hidden="true"><Sparkles size={18} /></span>
      <span className="guide__new-text">
        <strong>{t('guide.newForYou')}</strong>
        <span>{t('guide.newForYouHint')}</span>
      </span>
      <button type="button" className="btn btn--primary" onClick={onStart}>{t('guide.startTutorial')}</button>
    </Card>
  );
}
