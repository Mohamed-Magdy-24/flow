import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { DocumentTable } from '../documents/DocumentTable';

export function ApprovalsPage() {
  const { t } = useTranslation();
  const { activeSite } = useAuth();
  const [params, setParams] = useSearchParams();
  const query = useQuery({ queryKey: ['inbox', params.toString(), activeSite], queryFn: () => queries.inbox(params, activeSite) });

  return (
    <>
      <PageHeader title={t('approvals.title')} subtitle={t('approvals.subtitle')} />
      <Card flush>
        {query.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : query.isError ? (
          <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('common.retry')}</Button>} />
        ) : (
          <DocumentTable
            data={query.data!}
            emptyTitle={t('approvals.empty')}
            onPage={(p) => setParams(new URLSearchParams({ page: String(p) }))}
          />
        )}
      </Card>
    </>
  );
}
