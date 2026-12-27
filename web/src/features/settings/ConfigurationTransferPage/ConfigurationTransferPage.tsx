import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { EmptyState, SkeletonRows } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api } from '../../../shared/api/client';
import type { ConfigTransferRow } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import '.././ConfigurationTransferPage.css';
import { ConfigurationTransferCards, ConfigurationTransferHistory, useConfigurationTransferController } from './ConfigurationTransferCards';

export function ConfigurationTransferPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const allowed = can('configTransfer');
  const history = useQuery({
    queryKey: ['config-transfers'],
    queryFn: () => api<{ items: ConfigTransferRow[] }>('/configuration/transfers'),
    enabled: allowed,
  });
  const controller = useConfigurationTransferController(allowed);
  if (!allowed) return <EmptyState title={t('common.noAccessPage')} />;
  if (history.isLoading) return <SkeletonRows label={t('common.loading')} />;
  return (
    <>
      <PageHeader title={t('configTransfer.title')} subtitle={t('configTransfer.subtitle')} />
      <ConfigurationTransferCards controller={controller} />
      <ConfigurationTransferHistory
        rows={history.data?.items ?? []}
        showAll={controller.showAllTransfers}
        onToggle={() => controller.setShowAllTransfers((open) => !open)}
      />
    </>
  );
}
