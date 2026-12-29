import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '../../../design-system/components';
import '.././TourFlow.css';
import { useFocusTrap } from '../../../shared/hooks/useFocusTrap';
import { useTourNavigation, type TourFlowProps } from './useTourNavigation';
import { TourStage } from './TourStage';
import { TourProgress } from './TourProgress';

export function TourFlow(props: TourFlowProps) {
  const { steps, stepOfKey, skipLabel, finishLabel, onOpen, onDone } = props;
  const { t, i18n } = useTranslation();
  const rtl = i18n.language === 'ar';
  const { index, setIndex, heading, step, last } = useTourNavigation({ ...props, rtl });
  const BackIcon = rtl ? ArrowRight : ArrowLeft;
  const NextIcon = rtl ? ArrowLeft : ArrowRight;
  const overlay = useRef<HTMLDivElement>(null);
  useFocusTrap(overlay);

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={step.title} ref={overlay}>
      <div className="tour__aurora" aria-hidden="true">
        <span className="tour__blob tour__blob--accent" />
        <span className="tour__blob tour__blob--info" />
        <span className="tour__blob tour__blob--success" />
      </div>
      <div className="tour__card">
        {index > 0 && (
          <Button
            variant="ghost"
            className="tour__corner tour__corner--back"
            icon={<BackIcon size={16} />}
            onClick={() => setIndex(index - 1)}
          >
            {t('common.back')}
          </Button>
        )}
        <Button variant="ghost" className="tour__corner tour__corner--skip" onClick={onDone}>
          {skipLabel}
        </Button>

        <TourStage stepId={step.id} index={index} />

        <div className="tour__eyebrow">{step.eyebrow}</div>
        <div className="tour__count">{t(stepOfKey, { current: index + 1, total: steps.length })}</div>

        <div className="tour__copy" key={step.id}>
          <h1 className="tour__title" tabIndex={-1} ref={heading}>{step.title}</h1>
          <p className="tour__body">{step.body}</p>
        </div>

        {step.route && step.actionLabel && (
          <Button variant="secondary" className="tour__open" onClick={() => onOpen(step.route!)}>
            {step.actionLabel}
          </Button>
        )}

        <TourProgress steps={steps} index={index} stepOfKey={stepOfKey} />

        {last ? (
          <Button fullWidth className="tour__next" onClick={onDone}>{finishLabel}</Button>
        ) : (
          <Button fullWidth className="tour__next" onClick={() => setIndex(index + 1)}>
            {t('common.next')}
            <NextIcon size={16} aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}
