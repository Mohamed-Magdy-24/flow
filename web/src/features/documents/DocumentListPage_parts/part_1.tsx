import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, SkeletonRows, useToast } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { PageHeader } from '../../../layout/PageHeader';
import '.././DocumentListPage.css';
import { queries } from '../../../shared/api/queries';
import { useApiError } from '../../../shared/hooks/useApiError';
import type { DocumentType, SavedFilter } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { DocumentTable } from '.././DocumentTable';
import { useDebouncedCallback } from '../../../shared/hooks/useDebouncedCallback';
import { DocumentListControls } from './part_2';

export function DocumentListPage({ scope }: { scope: 'mine' | 'visible' }) {
  const { t, i18n } = useTranslation();
  const { can, activeSite, profile } = useAuth();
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
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameName, setRenameName] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [shareKind, setShareKind] = useState<'user' | 'role' | 'site'>('user');
  const [shareTarget, setShareTarget] = useState('');
  const [selectedSavedId, setSelectedSavedId] = useState('');
  const [exporting, setExporting] = useState(false);

  const FILTER_KEYS = ['q', 'status', 'type', 'sort', 'createdFrom', 'createdTo', 'amountMin', 'amountMax', 'currency', 'creatorId', 'handlerId', 'siteId'] as const;
  const currentFilterParams = (): SavedFilter['params'] => {
    const out: Record<string, string> = {};
    for (const k of FILTER_KEYS) {
      const v = params.get(k);
      if (v) out[k] = v;
    }
    return out;
  };
  const activeSaved = savedFilters.data?.items.find((f) => FILTER_KEYS.every((k) => (f.params[k] ?? '') === (params.get(k) ?? '')));
  // The filter being managed stays selected while its controls are edited, so "update to
  // current filters" can save the edited set back into it.
  const managedSaved = savedFilters.data?.items.find((f) => f.id === selectedSavedId) ?? activeSaved;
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
  const invalidateSaved = () => queryClient.invalidateQueries({ queryKey: ['saved-filters'] });
  const updateMut = useMutation({
    mutationFn: (body: { name?: string; params?: SavedFilter['params'] }) => queries.savedFilterUpdate(managedSaved!.id, body),
    onSuccess: async () => {
      setRenameOpen(false);
      toast('success', t('documents.filterUpdated'));
      await invalidateSaved();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const shareMut = useMutation({
    mutationFn: () =>
      queries.savedFilterShare(managedSaved!.id, {
        subjectKind: shareKind,
        ...(shareKind === 'user' ? { userId: shareTarget } : shareKind === 'role' ? { role: shareTarget } : { siteId: shareTarget }),
      }),
    onSuccess: async () => {
      setShareTarget('');
      toast('success', t('documents.filterShared'));
      await invalidateSaved();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const unshareMut = useMutation({
    mutationFn: (shareId: string) => queries.savedFilterUnshare(managedSaved!.id, shareId),
    onSuccess: async () => {
      toast('success', t('documents.filterUnshared'));
      await invalidateSaved();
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
  // Typing searches after a short pause instead of on blur; the debounce
  // keeps one request per pause, never one per keystroke.
  const debouncedUpdate = useDebouncedCallback(update, 300);

  return <>
    <FactoryScope />
    <PageHeader title={scope === 'mine' ? t('documents.mineTitle') : t('documents.allTitle')} actions={can('reports.export') ? <Button variant="secondary" onClick={() => void exportCsv()} disabled={exporting}><Download size={15} />{t('dashboard.export')}</Button> : undefined} />
    <DocumentListControls
      scope={scope} params={params} types={types.data?.items ?? []} typeName={typeName} savedFilters={savedFilters.data?.items ?? []} managedSaved={managedSaved} profile={profile}
      hasFilters={FILTER_KEYS.some((key) => params.get(key))} saveOpen={saveOpen} filterName={filterName} renameOpen={renameOpen} renameName={renameName} shareOpen={shareOpen} shareKind={shareKind} shareTarget={shareTarget}
      savePending={saveMut.isPending} updatePending={updateMut.isPending} deletePending={delMut.isPending} sharePending={shareMut.isPending} unsharePending={unshareMut.isPending}
      update={update} debouncedUpdate={debouncedUpdate}
      onChooseSaved={(id) => { const filter = savedFilters.data?.items.find((item) => item.id === id); setSelectedSavedId(id); if (filter) { const next = new URLSearchParams(); for (const [key, value] of Object.entries(filter.params)) if (value) next.set(key, String(value)); setParams(next); } }}
      onSaveOpen={() => setSaveOpen(true)} onRenameOpen={() => { setRenameName(managedSaved!.name); setRenameOpen(true); }} onShareOpen={() => setShareOpen(true)}
      onSaveClose={() => setSaveOpen(false)} onRenameClose={() => setRenameOpen(false)} onShareClose={() => setShareOpen(false)}
      onFilterNameChange={setFilterName} onRenameNameChange={setRenameName} onSave={() => saveMut.mutate()}
      onUpdateFilters={() => updateMut.mutate({ params: currentFilterParams() })} onRename={() => updateMut.mutate({ name: renameName.trim() })}
      onDelete={() => delMut.mutate(managedSaved!.id)} onShare={() => shareMut.mutate()} onUnshare={(id) => unshareMut.mutate(id)}
      onShareKindChange={(kind) => { setShareKind(kind); setShareTarget(''); }} onShareTargetChange={setShareTarget} onClear={() => setParams(new URLSearchParams())}
    />
    <Card flush>
      {query.isLoading ? <SkeletonRows label={t('common.loading')} /> : query.isError ? <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('common.retry')}</Button>} /> : <DocumentTable
        data={query.data!} emptyTitle={t('documents.empty')} emptyBody={t('documents.emptyHint')}
        onPage={(page) => { const next = new URLSearchParams(params); next.set('page', String(page)); setParams(next); }}
      />}
    </Card>
  </>;
}
