import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState, SkeletonRows, Table, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { formatDateTime } from '../../shared/format';

type Row = { id: string; action: string; entity: string; entityId: string | null; at: string };

/** The account's own audit trail (security.ownAudit). Only your own actions, never anyone else's. */
export function MyActivityPage() {
  const { t, i18n } = useTranslation();
  const q = useQuery({ queryKey: ['my-audit'], queryFn: () => api<{ items: Row[] }>('/me/audit') });
  if (q.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (q.isError || !q.data) return <EmptyState tone="error" title={t('errors.unknown')} />;
  const columns: Column<Row>[] = [
    { key: 'at', header: t('audit.colWhen'), render: (r) => formatDateTime(r.at, i18n.language) },
    { key: 'action', header: t('audit.colAction'), render: (r) => r.action },
    { key: 'entity', header: t('audit.colEntity'), render: (r) => r.entity },
  ];
  return (
    <>
      <PageHeader title={t('granular.activityTitle')} subtitle={t('granular.activitySubtitle')} />
      <Card>{q.data.items.length === 0 ? <EmptyState title={t('audit.empty')} /> : <Table columns={columns} rows={q.data.items} rowKey={(r) => r.id} />}</Card>
    </>
  );
}
