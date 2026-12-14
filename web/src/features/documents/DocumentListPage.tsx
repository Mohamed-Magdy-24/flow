import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, Input, Select, SkeletonRows, useToast } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import './DocumentListPage.css';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import type { DocumentType, SavedFilter } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { DocumentTable } from './DocumentTable';

const STATUSES = ['DRAFT', 'IN_REVIEW', 'AT_PURCHASING', 'RETURNED_TO_ADMIN', 'RETURNED', 'APPROVED', 'PAID', 'CANCELLED'] as const;

/** Filters live in the URL so lists can be shared and survive reloads (spec 7.9). */
export function DocumentListPage({ scope }: { scope: 'mine' | 'visible' }) {
  const { t, i18n } = useTranslation();
  const { can, activeSite } = useAuth();
  const [params, setParams] = useSearchParams();

  const apiParams = new URLSearchParams(params);
  apiParams.set('scope', scope);
  const query = useQuery({ queryKey: ['documents', scope, params.toString(), activeSite], queryFn: () => queries.documents(apiParams, activeSite) });

  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const savedFilters = useQuery({ queryKey: ['saved-filters'], queryFn: queries.savedFilters });
  // The filter offers the types the installation actually has, never a fixed list.
  const types = useQuery({ queryKey: ['document-types'], queryFn: queries.documentTypes });
  const typeName = (t: DocumentType) => (i18n.language === 'ar' ? t.nameAr : t.nameEn) || t.code;
  const [saveOpen, setSaveOpen] = useState(false);
  const [filterName, setFilterName] = useState('');
  const [exporting, setExporting] = useState(false);

  const FILTER_KEYS = ['q', 'status', 'type', 'sort'] as const;
  const currentFilterParams = (): SavedFilter['params'] => {
    const out: Record<string, string> = {};
    for (const k of FILTER_KEYS) {
      const v = params.get(k);
      if (v) out[k] = v;
    }
    return out;
  };
  const activeSaved = savedFilters.data?.items.find((f) => FILTER_KEYS.every((k) => (f.params[k] ?? '') === (params.get(k) ?? '')));
  const saveMut = useMutation({
    mutationFn: () => queries.savedFilterCreate(filterName.trim(), currentFilterParams()),
    onSuccess: async () => {
      setSaveOpen(false);
      setFilterName('');
      toast('success', t('documents.filterSaved'));
      await queryClient.invalidateQueries({ queryKey: ['saved-filters'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => queries.savedFilterRemove(id),
    onSuccess: async () => {
      toast('success', t('documents.filterDeleted'));
      await queryClient.invalidateQueries({ queryKey: ['saved-filters'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows: string[][] = [['number', 'type', 'summary', 'amount', 'currency', 'status', 'step', 'waiting_for', 'factory', 'created_by', 'updated_at']];
      for (let page = 1; page <= 5; page += 1) {
        const p = new URLSearchParams(params);
        p.set('scope', scope);
        p.set('page', String(page));
        p.set('page_size', '100');
        p.set('export', '1');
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
      <FactoryScope />
      <PageHeader
        title={scope === 'mine' ? t('documents.mineTitle') : t('documents.allTitle')}
        actions={
          can('reports.export') ? (
            <Button variant="secondary" onClick={() => void exportCsv()} disabled={exporting}>
              <Download size={15} />
              {t('dashboard.export')}
            </Button>
          ) : undefined
        }
      />
      <form className="docfilters" onSubmit={(e) => e.preventDefault()}>
        <div className="docfilters__search">
          <Input label={t('common.search')} defaultValue={params.get('q') ?? ''} placeholder={t('documents.searchPlaceholder')} maxLength={100} onBlur={(e) => update('q', e.target.value.trim())} />
        </div>
        <Select label={t('common.type')} value={params.get('type') ?? ''} onChange={(e) => update('type', e.target.value)}>
          <option value="">{t('common.all')} · {t('common.type')}</option>
          {(types.data?.items ?? []).map((ty) => (
            <option key={ty.code} value={ty.code}>
              {typeName(ty)}
            </option>
          ))}
        </Select>
        <Select label={t('documents.sortLabel')} value={params.get('sort') ?? ''} onChange={(e) => update('sort', e.target.value)}>
          <option value="">{t('documents.sortUpdated')}</option>
          <option value="waiting">{t('documents.sortWaiting')}</option>
        </Select>
        <Select
          label={t('documents.savedFilters')}
          value={activeSaved?.id ?? ''}
          onChange={(e) => {
            const f = savedFilters.data?.items.find((x) => x.id === e.target.value);
            if (f) {
              const next = new URLSearchParams();
              for (const [k, v] of Object.entries(f.params)) if (v) next.set(k, String(v));
              setParams(next);
            }
          }}
        >
          <option value="">{t('documents.savedFiltersPlaceholder')}</option>
          {(savedFilters.data?.items ?? []).map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </Select>
        <div className="docfilters__actions">
          <Button variant="secondary" type="button" onClick={() => setSaveOpen(true)}>{t('documents.saveFilter')}</Button>
          {activeSaved && (
            <Button variant="ghost" type="button" loading={delMut.isPending} onClick={() => delMut.mutate(activeSaved.id)}>{t('common.delete')}</Button>
          )}
        </div>
        <Select label={t('common.status')} value={params.get('status') ?? ''} onChange={(e) => update('status', e.target.value)}>
          <option value="">{t('common.all')} · {t('common.status')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`status.${s}`)}
            </option>
          ))}
        </Select>
      </form>
      {saveOpen && (
        <Dialog
          title={t('documents.saveFilterTitle')}
          onClose={() => setSaveOpen(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setSaveOpen(false)}>{t('common.cancel')}</Button>
              <Button disabled={!filterName.trim()} loading={saveMut.isPending} onClick={() => saveMut.mutate()}>{t('documents.saveFilter')}</Button>
            </>
          }
        >
          <Input label={t('documents.filterName')} value={filterName} onChange={(e) => setFilterName(e.target.value)} maxLength={60} />
        </Dialog>
      )}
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
