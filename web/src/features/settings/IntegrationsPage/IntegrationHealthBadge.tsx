import { useTranslation } from 'react-i18next';
import { Badge } from '../../../design-system/components';
import type { Integration } from '../../../shared/api/types';

/**
 * How a connection answered the last time it was asked. A connection nobody has asked yet shows nothing:
 * a badge saying it was not tested tells a person about our bookkeeping, not about his connection, and the
 * row already offers the test that answers it.
 */
export function IntegrationHealthBadge({ health }: { health: Integration['health'] }) {
  const { t } = useTranslation();
  if (health !== 'healthy' && health !== 'unhealthy') return null;
  return <Badge tone={health === 'healthy' ? 'success' : 'danger'}>{t(`integrations.health.${health}`)}</Badge>;
}
