import { useTranslation } from 'react-i18next';
import { Badge, type Tone } from '../../design-system/components';
import type { DocumentStatus } from '../../shared/api/types';

const TONE: Record<DocumentStatus, Tone> = {
  DRAFT: 'neutral',
  IN_REVIEW: 'info',
  AT_PURCHASING: 'info',
  RETURNED_TO_ADMIN: 'warning',
  RETURNED: 'warning',
  APPROVED: 'success',
  PAID: 'success',
  CANCELLED: 'danger',
};

/** The badge tone follows the state machine; the words come from the type's own status list when it has one. */
export function StatusBadge({ status, label }: { status: DocumentStatus; label?: string | undefined }) {
  const { t } = useTranslation();
  return <Badge tone={TONE[status]}>{label ?? t(`status.${status}`)}</Badge>;
}
