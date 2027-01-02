import { useTranslation } from 'react-i18next';
import { LoadingMark } from '../../../design-system/components';
import { CHIP_ICON, CHIP_LABEL, chipsFor } from './tourChips';

export function TourStage({ stepId, index }: { stepId: string; index: number }) {
  const { t } = useTranslation();
  return (
    <div className="tour__stage" aria-hidden="true">
      <span className="tour__ring tour__ring--outer" />
      <span className="tour__ring tour__ring--inner" />
      <span className="tour__mark">
        <LoadingMark size={176} />
      </span>
      {chipsFor(stepId, index).map((chip, i) => {
        const ChipIcon = CHIP_ICON[chip];
        return (
          <span key={`${stepId}-${chip}`} className={`tour__chip tour__chip--${chip} tour__chip--pos-${i}`}>
            <ChipIcon size={14} />
            {t(CHIP_LABEL[chip])}
          </span>
        );
      })}
    </div>
  );
}
