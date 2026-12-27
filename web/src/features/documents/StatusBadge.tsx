import { useTranslation } from 'react-i18next';
import { Badge, type Tone } from '../../design-system/components';
import { DocumentStatus } from '../../shared/api/types';
const TONE: { [K in DocumentStatus]: Tone } = {
  [DocumentStatus.Draft]: 'neutral',
  [DocumentStatus.InReview]: 'info',
  [DocumentStatus.AtPurchasing]: 'info',
  [DocumentStatus.ReturnedToAdmin]: 'warning',
  [DocumentStatus.Returned]: 'warning',
  [DocumentStatus.Approved]: 'success',
  [DocumentStatus.Paid]: 'success',
  [DocumentStatus.Cancelled]: 'danger',
};

/** The badge tone follows the state machine; the words come from the type's own status list when it has one. */
export function StatusBadge({ status, label }: { status: DocumentStatus; label?: string | undefined }) {
  const { t } = useTranslation();
  return <Badge tone={TONE[status]}>{label ?? t(`status.${status}`)}</Badge>;
}
