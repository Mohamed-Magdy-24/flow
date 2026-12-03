import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, Input, Select, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import './DocumentListPage.css';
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

  const [exporting, setExporting] = useState(false);
  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows: string[][] = [['number', 'type', 'summary', 'amount', 'currency', 'status', 'step', 'waiting_for', 'factory', 'created_by', 'updated_at']];
      for (let page = 1; page <= 5; page += 1) {
        const p = new URLSearchParams(params);
        p.set('scope', scope);
        p.set('page', String(page));
        p.set('page_size', '100');
        const res = await queries.documents(p, activeSite);
        for (const d of res.items) {
          rows.push([d.number ?? '', t(`docTypes.${d.typeCode}`, { defaultValue: d.typeCode }), d.summary, d.amount ?? '', d.currency ?? '', t(`status.${d.status}`, { defaultValue: d.status }), d.currentStep !== null && d.stepTotal !== null ? `${d.currentStep}/${d.stepTotal}` : '', d.stepRole ? t(`roles.${d.stepRole}`, { defaultValue: d.stepRole }) : '', d.siteCode, d.creatorName, d.updatedAt]);
        }
        if (res.items.length < 100) break;
      }
      const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(',')).join('\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `flow-documents-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page');
    setParams(next);
  };

  return (
    <>
      <PageHeader
        title={scope === 'mine' ? t('documents.mineTitle') : t('documents.allTitle')}
        actions={
          <Button variant="secondary" onClick={() => void exportCsv()} disabled={exporting}>
            <Download size={15} />
            {t('dashboard.export')}
          </Button>
        }
      />
      <form className="docfilters" onSubmit={(e) => e.preventDefault()}>
        <div className="docfilters__search">
          <Input label={t('common.search')} defaultValue={params.get('q') ?? ''} placeholder={t('documents.searchPlaceholder')} maxLength={100} onBlur={(e) => update('q', e.target.value.trim())} />
        </div>
        <Select label={t('common.type')} value={params.get('type') ?? ''} onChange={(e) => update('type', e.target.value)}>
          <option value="">{t('common.all')} · {t('common.type')}</option>
          {TYPES.map((c) => (
            <option key={c} value={c}>
              {t(`docTypes.${c}`)}
            </option>
          ))}
        </Select>
        <Select label={t('documents.sortLabel')} value={params.get('sort') ?? ''} onChange={(e) => update('sort', e.target.value)}>
          <option value="">{t('documents.sortUpdated')}</option>
          <option value="waiting">{t('documents.sortWaiting')}</option>
        </Select>
        <Select label={t('common.status')} value={params.get('status') ?? ''} onChange={(e) => update('status', e.target.value)}>
          <option value="">{t('common.all')} · {t('common.status')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </Select>
      </form>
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
