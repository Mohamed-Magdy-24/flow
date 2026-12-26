import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useSearchParams } from 'react-router-dom';
import { AuditFilters, AuditResults } from './AuditPageParts';

export function AuditPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [user, setUser] = useState(params.get('user') ?? '');
  const [document, setDocument] = useState(params.get('document') ?? '');
  const allowed = can('viewAudit');
  const query = useQuery({ queryKey: ['audit-log', params.toString()], queryFn: () => queries.auditLog(params), enabled: allowed });
  const apply = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value.trim()) next.set(key, value.trim());
    else next.delete(key);
    next.delete('page');
    setParams(next);
  };
  if (!allowed) return <EmptyState title={t('errors.forbidden', { defaultValue: 'Not allowed' })} />;
  return (
    <>
      <PageHeader title={t('audit.title')} subtitle={t('audit.subtitle')} />
      <AuditFilters user={user} document={document} t={t} onUser={setUser} onDocument={setDocument} onApply={apply} />
      <AuditResults
        data={query.data}
        loading={query.isLoading}
        error={query.isError}
        t={t}
        language={i18n.language}
        onRetry={() => void query.refetch()}
        onPage={(page) => {
          const next = new URLSearchParams(params);
          next.set('page', String(page));
          setParams(next);
        }}
      />
    </>
  );
}
