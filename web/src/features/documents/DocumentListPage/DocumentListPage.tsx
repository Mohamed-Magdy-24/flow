import { useQuery } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, SkeletonRows } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import type { DocumentType } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { DocumentTable } from '../DocumentTable';
import { useDebouncedCallback } from '../../../shared/hooks/useDebouncedCallback';
import { DocumentListControls } from './DocumentListControls';
import { currentFilterParams, FILTER_KEYS, useSavedFilterActions } from './useSavedFilterActions';
import { useDocumentExport } from './useDocumentExport';
import '../DocumentListPage.css';
export function DocumentListPage({ scope }: { scope: 'mine' | 'visible' }) {
  const { t, i18n } = useTranslation();
  const { can, activeSite, profile } = useAuth();
  const [params, setParams] = useSearchParams();

  const apiParams = new URLSearchParams(params);
  apiParams.set('scope', scope);
  const query = useQuery({ queryKey: ['documents', scope, params.toString(), activeSite], queryFn: () => queries.documents(apiParams, activeSite) });

  const savedFilters = useQuery({ queryKey: ['saved-filters'], queryFn: queries.savedFilters });
  // The filter offers the types the installation actually has, never a fixed list.
  const types = useQuery({ queryKey: ['document-types'], queryFn: queries.documentTypes });
  const typeName = (t: DocumentType) => (i18n.language === 'ar' ? t.nameAr : t.nameEn) || t.code;
  const { state, setter } = useViewModelState({ selectedSavedId: '' });
  const { selectedSavedId } = state; const setSelectedSavedId = setter('selectedSavedId');
  const activeSaved = savedFilters.data?.items.find((f) => FILTER_KEYS.every((k) => (f.params[k] ?? '') === (params.get(k) ?? '')));
  // The filter being managed stays selected while its controls are edited, so "update to
  // current filters" can save the edited set back into it.
  const managedSaved = savedFilters.data?.items.find((f) => f.id === selectedSavedId) ?? activeSaved;
  const actions = useSavedFilterActions(managedSaved);
  const { exporting, exportCsv } = useDocumentExport(scope, params, activeSite);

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
      hasFilters={FILTER_KEYS.some((key) => params.get(key))} saveOpen={actions.saveOpen} filterName={actions.filterName} renameOpen={actions.renameOpen} renameName={actions.renameName} shareOpen={actions.shareOpen} shareKind={actions.shareKind} shareTarget={actions.shareTarget}
      savePending={actions.saveMut.isPending} updatePending={actions.updateMut.isPending} deletePending={actions.delMut.isPending} sharePending={actions.shareMut.isPending} unsharePending={actions.unshareMut.isPending}
      update={update} debouncedUpdate={debouncedUpdate}
      onChooseSaved={(id) => { const filter = savedFilters.data?.items.find((item) => item.id === id); setSelectedSavedId(id); if (filter) { const next = new URLSearchParams(); for (const [key, value] of Object.entries(filter.params)) if (value) next.set(key, String(value)); setParams(next); } }}
      onSaveOpen={() => actions.setSaveOpen(true)} onRenameOpen={() => { actions.setRenameName(managedSaved!.name); actions.setRenameOpen(true); }} onShareOpen={() => actions.setShareOpen(true)}
      onSaveClose={() => actions.setSaveOpen(false)} onRenameClose={() => actions.setRenameOpen(false)} onShareClose={() => actions.setShareOpen(false)}
      onFilterNameChange={actions.setFilterName} onRenameNameChange={actions.setRenameName} onSave={() => actions.saveMut.mutate(currentFilterParams(params))}
      onUpdateFilters={() => actions.updateMut.mutate({ params: currentFilterParams(params) })} onRename={() => actions.updateMut.mutate({ name: actions.renameName.trim() })}
      onDelete={() => actions.delMut.mutate(managedSaved!.id)} onShare={() => actions.shareMut.mutate()} onUnshare={(id) => actions.unshareMut.mutate(id)}
      onShareKindChange={(kind) => { actions.setShareKind(kind); actions.setShareTarget(''); }} onShareTargetChange={actions.setShareTarget} onClear={() => setParams(new URLSearchParams())}
    />
    <Card flush>
      {query.isLoading ? <SkeletonRows label={t('common.loading')} /> : query.isError ? <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void query.refetch()}>{t('common.retry')}</Button>} /> : <DocumentTable
        data={query.data!} emptyTitle={t('documents.empty')} emptyBody={t('documents.emptyHint')}
        onPage={(page) => { const next = new URLSearchParams(params); next.set('page', String(page)); setParams(next); }}
      />}
    </Card>
  </>;
}
