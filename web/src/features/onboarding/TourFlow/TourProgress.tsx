import { useTranslation } from 'react-i18next';
import type { TourStep } from './tourChips';

/** Progress dots, exposed to assistive tech as a progressbar. */
export function TourProgress({ steps, index, stepOfKey }: { steps: TourStep[]; index: number; stepOfKey: string }) {
  const { t } = useTranslation();
  return (
    <div
      className="tour__dots"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={steps.length}
      aria-valuenow={index + 1}
      aria-label={t(stepOfKey, { current: index + 1, total: steps.length })}
    >
      {steps.map((s, i) => (
        <span
          key={s.id}
          aria-hidden="true"
          className={i === index ? 'tour__dot tour__dot--now' : i < index ? 'tour__dot tour__dot--done' : 'tour__dot'}
        />
      ))}
    </div>
  );
}
