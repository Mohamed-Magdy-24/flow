import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState, QueryError, SkeletonRows, Table, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';

import { DateText } from '../../shared/DateText';

type Row = { id: string; action: string; entity: string; entityId: string | null; at: string };

/** The account's own audit trail (security.ownAudit). Only your own actions, never anyone else's. */
export function MyActivityPage() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: ['my-audit'], queryFn: () => api<{ items: Row[] }>('/me/audit') });
  if (q.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (q.isError || !q.data) return <QueryError onRetry={() => { void q.refetch(); }} />;
  const columns: Column<Row>[] = [
    { key: 'at', header: t('audit.colWhen'), render: (r) => <DateText value={r.at} withTime /> },
    // The same labels the settings log reads: a person's own trail should not print a code where the
    // full log prints a sentence. A code with no label keeps the code rather than a blank.
    { key: 'action', header: t('audit.colAction'), render: (r) => t(`audit.action.${r.action}`, { defaultValue: r.action }) },
    { key: 'entity', header: t('audit.colEntity'), render: (r) => t(`audit.entity.${r.entity}`, { defaultValue: r.entity }) },
  ];
  return (
    <>
      <PageHeader title={t('granular.activityTitle')} subtitle={t('granular.activitySubtitle')} />
      <Card>{q.data.items.length === 0 ? <EmptyState title={t('audit.empty')} /> : <Table columns={columns} rows={q.data.items} rowKey={(r) => r.id} />}</Card>
    </>
  );
}
