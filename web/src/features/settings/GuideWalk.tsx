import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight, Volume2, VolumeX, X } from 'lucide-react';
import { Card } from '../../design-system/components';
import { useSpeech } from './useSpeech';
import type { GuideCardEntry } from './GuideGroups';

/**
 * The Guide teaching inside the Guide: one feature at a time, in the order he takes them, each step
 * read aloud if the person wants a voice.
 *
 * His section 6: the "start here" card and "start the explanation" used to leave for the onboarding
 * screen, and both had to "open the Guide page itself, explaining step by step logically and with
 * voice". So the walk is a panel on this page: it names the step, explains the thing, offers the
 * exact screen, and can read the explanation in the language the person is already reading.
 */
export function GuideWalk({ entries, onClose }: { entries: readonly GuideCardEntry[]; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const [index, setIndex] = useState(0);
  const [voiceOn, setVoiceOn] = useState(true);
  const { available, unavailableReason, speaking, speak, stop } = useSpeech(i18n.language);

  const step = entries[Math.min(index, entries.length - 1)];
  const spoken = useMemo(() => (step ? `${step.title}. ${step.body}` : ''), [step]);

  useEffect(() => {
    if (voiceOn && available && spoken) speak(spoken);
    else stop();
  }, [voiceOn, available, spoken, speak, stop]);

  if (!step) return null;
  const last = index >= entries.length - 1;

  return (
    <Card className="guide__walk" role="region" aria-label={t('guide.walk.title')}>
      <div className="guide__walk-head">
        <span className="guide__walk-step">{t('guide.walk.step', { index: index + 1, total: entries.length })}</span>
        <div className="guide__walk-tools">
          <button type="button" className="btn btn--ghost btn--sm" aria-pressed={voiceOn}
            disabled={!available} title={unavailableReason ? t(unavailableReason) : undefined}
            onClick={() => setVoiceOn((on) => !on)}>
            {voiceOn && available ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
            {voiceOn && available ? t('guide.walk.voiceOff') : t('guide.walk.voiceOn')}
          </button>
          {available && !voiceOn && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => speak(spoken)}>
              <Volume2 size={16} aria-hidden="true" /> {t('guide.walk.listen')}
            </button>
          )}
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose} aria-label={t('guide.walk.close')}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <h2 className="guide__walk-name">{step.title}</h2>
      <p className="guide__walk-body">{step.body}</p>
      <div className="guide__walk-actions">
        <button type="button" className="btn btn--secondary" disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}>
          <ChevronLeft size={16} aria-hidden="true" /> {t('guide.walk.prev')}
        </button>
        {last ? (
          <button type="button" className="btn btn--primary" onClick={onClose}>{t('guide.walk.done')}</button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={() => setIndex((i) => i + 1)}>
            {t('guide.walk.next')} <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
        <Link className="btn btn--ghost" to={step.route} onClick={onClose}>
          {step.action} <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
      {unavailableReason && <span className="guide__walk-note">{t(unavailableReason)}</span>}
      {speaking && <span className="guide__walk-live" aria-live="polite">{t('guide.walk.speaking')}</span>}
    </Card>
  );
}
