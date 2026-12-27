

import { useTranslation } from 'react-i18next';

import { Card, EmptyState, Table, type Column } from '../../../design-system/components';

import type { DocumentDetail } from '../../../shared/api/types';

import { DateText } from '../../../shared/DateText';

export function Handover({ doc }: { doc: DocumentDetail }) {
  const { t } = useTranslation();
  const rows = doc.handover;
  const columns: Column<(typeof rows)[number]>[] = [
    { key: 'action', header: t('detail.columns.action'), render: (r) => t(`detail.kind.${r.kind}`) },
    { key: 'stage', header: t('detail.columns.stage'), render: (r) => (r.step_no ? String(r.step_no) : '') },
    { key: 'by', header: t('detail.columns.by'), render: (r) => r.actor_name },
    { key: 'when', header: t('detail.columns.when'), render: (r) => <DateText value={r.handed_over_at} withTime /> },
    { key: 'reason', header: t('detail.columns.reason'), render: (r) => r.reason ?? '' },
  ];
  return <Card flush>{rows.length ? <Table columns={columns} rows={rows} rowKey={(r) => `${r.handed_over_at}-${r.kind}-${r.step_no}`} /> : <EmptyState title={t('detail.handoverEmpty')} />}</Card>;
}
