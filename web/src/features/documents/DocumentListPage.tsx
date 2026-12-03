import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, Input, Select, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { DocumentTable } from './DocumentTable';

const STATUSES = ['DRAFT', 'IN_REVIEW', 'AT_PURCHASING', 'RETURNED_TO_ADMIN', 'RETURNED', 'APPROVED', 'CANCELLED'] as const;
const TYPES = ['PR', 'CDV', 'PCV'] as const;

/** Filters live in the URL so lists can be shared and survive reloads (spec 7.9). */
export function DocumentListPage({ scope }: { scope: 'mine' | 'visible' }) {
  const { t } = useTranslation();
  const { activeSite } = useAuth();
  const [params, setParams] = useSearchParams();

  const apiParams = new URLSearchParams(params);
  apiParams.set('scope', scope);
  const query = useQuery({ queryKey: ['documents', scope, params.toString(), activeSite], queryFn: () => queries.documents(apiParams, activeSite) });

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  };

  return (
    <>
      <PageHeader title={scope === 'mine' ? t('documents.mineTitle') : t('documents.allTitle')} />
      <Card>
        <form
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)' }}
          onSubmit={(e) => e.preventDefault()}
        >
          <Input label={t('common.search')} defaultValue={params.get('q') ?? ''} placeholder={t('documents.searchPlaceholder')} maxLength={100} onBlur={(e) => update('q', e.target.value.trim())} />
          <Select label={t('common.status')} value={params.get('status') ?? ''} onChange={(e) => update('status', e.target.value)}>
            <option value="">{t('common.all')}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </Select>
          <Select label={t('common.type')} value={params.get('type') ?? ''} onChange={(e) => update('type', e.target.value)}>
            <option value="">{t('common.all')}</option>
            {TYPES.map((c) => (
              <option key={c} value={c}>
                {t(`docTypes.${c}`)}
              </option>
            ))}
          </Select>
        </form>
      </Card>
      <Card flush>
        {query.isLoading ? (
          <SkeletonRows label={t('common.loading')} />
        ) : query.isError ? (
          <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('common.retry')}</Button>} />
        ) : (
          <DocumentTable
            data={query.data!}
            emptyTitle={t('documents.empty')}
            emptyBody={t('documents.emptyHint')}
            onPage={(p) => {
              const next = new URLSearchParams(params);
              next.set('page', String(p));
              setParams(next);
            }}
          />
        )}
      </Card>
    </>
  );
}
