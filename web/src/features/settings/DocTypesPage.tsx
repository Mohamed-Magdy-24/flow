import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, QueryError, SkeletonRows, Table, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { AdminDocType } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';

export function DocTypesPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const navigate = useNavigate();
  const allowed = can('manageDocuments');
  const list = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes, enabled: allowed });
  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (list.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (list.isError) return <QueryError onRetry={() => { void list.refetch(); }} />;
  const ar = i18n.language === 'ar';

  const columns: Column<AdminDocType>[] = [
    { key: 'code', header: t('docadmin.code'), render: (d) => <strong>{d.code}</strong> },
    {
      key: 'name', header: t('common.name'),
      render: (d) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {ar ? d.nameAr : d.nameEn}
          {d.isDemo && <Badge tone="warning">{t('docadmin.demo')}</Badge>}
        </span>
      ),
    },
    {
      key: 'steps', header: t('docadmin.steps'),
      render: (d) => (
        <span style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
          {d.steps.map((s, i) => <Badge key={i} tone="neutral">{i + 1}. {t(`roles.${s.roleCode}`, { defaultValue: s.roleCode })}</Badge>)}
        </span>
      ),
    },
    { key: 'fields', header: t('docadmin.fields'), render: (d) => d.formSchema.fields.length },
    { key: 'att', header: t('docadmin.minAttachments'), render: (d) => (d.minAttachments ? t('docadmin.at', { count: d.minAttachments }) : '—') },
    { key: 'flight', header: t('docadmin.inFlight'), render: (d) => d.inFlight },
    { key: 'enabled', header: t('common.status'), render: (d) => <Badge tone={d.enabled ? 'success' : 'neutral'}>{d.enabled ? t('docadmin.enabled') : t('docadmin.disabled')}</Badge> },
    { key: 'act', header: '', render: (d) => <Button size="sm" variant="secondary" onClick={() => navigate(`/settings/document-types/${d.id}`)}>{t('docadmin.edit')}</Button> },
  ];

  return (
    <>
      <PageHeader title={t('docadmin.title')} subtitle={t('docadmin.subtitle')} actions={<Button onClick={() => navigate('/settings/document-types/new')}>{t('docadmin.new')}</Button>} />
      {list.data!.items.length === 0 ? (
        <EmptyState title={t('docadmin.emptyTitle')} body={t('docadmin.emptyBody')}
          action={<Button onClick={() => navigate('/settings/document-types/new')}>{t('docadmin.new')}</Button>} />
      ) : (
        <Card><Table columns={columns} rows={list.data!.items} rowKey={(d) => d.id} /></Card>
      )}
    </>
  );
}
