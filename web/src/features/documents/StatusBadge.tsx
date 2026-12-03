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

export function StatusBadge({ status }: { status: DocumentStatus }) {
  const { t } = useTranslation();
  return <Badge tone={TONE[status]}>{t(`status.${status}`)}</Badge>;
}
