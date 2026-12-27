import { useTranslation } from 'react-i18next';
import { Badge } from '../../../design-system/components';
import type { Integration } from '../../../shared/api/types';

/** Health state of an integration connection, as a toned badge. */
export function IntegrationHealthBadge({ health }: { health: Integration['health'] }) {
  const { t } = useTranslation();
  const tone = health === 'healthy' ? 'success' : health === 'unhealthy' ? 'danger' : 'neutral';
  return <Badge tone={tone}>{t(`integrations.health.${health}`)}</Badge>;
}
