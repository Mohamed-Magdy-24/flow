import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Card, EmptyState, SkeletonRows } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import { NavisionRecordView } from './NavisionParts';

interface NavisionModuleView { q: string; editing: string | null; draft: { [key: string]: string }; notice: string | null }

export function NavisionModulePage() {
  const { t } = useTranslation();
  const apiError = useApiError();
  const { integrationId = '', sourceId = '' } = useParams();
  const client = useQueryClient();
  const { state, setter } = useViewModelState<NavisionModuleView>(() => ({ q: '', editing: null, draft: {}, notice: null }));
  const { q, editing, draft, notice } = state;
  const setQ = setter('q'); const setEditing = setter('editing');
  const setDraft = setter('draft'); const setNotice = setter('notice');
  const params = new URLSearchParams({ page: '1', page_size: '50' });
  if (q.trim()) params.set('q', q.trim());
  const records = useQuery({
    queryKey: ['nav-module-records', integrationId, sourceId, params.toString()],
    queryFn: () => queries.navModuleRecords(integrationId, sourceId, params),
    refetchInterval: 5000,
  });
  const reachable = useQuery({
    queryKey: ['nav-reachable', integrationId, sourceId],
    queryFn: () => queries.navReachableModules(integrationId, sourceId),
  });
  const write = useMutation({
    mutationFn: (body: { action: 'create' | 'update' | 'delete'; key?: string; values?: {[key: string]: string} }) =>
      queries.navModuleWrite(integrationId, sourceId, body),
    onSuccess: (result) => {
      setNotice(t('navision.saved', { ms: result.latencyMs }));
      setEditing(null);
      void client.invalidateQueries({ queryKey: ['nav-module-records', integrationId, sourceId] });
    },
    onError: (error) => setNotice(apiError(error)),
  });
  if (records.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (records.isError || !records.data) {
    return <EmptyState tone="error" title={t('navision.unreachable')}
      action={<Link to="/settings/integrations">{t('navision.linkMine')}</Link>} />;
  }
  const reach = reachable.data;
  return (
    <>
      <Card title={t('navision.reachableTitle')}>
        {reachable.isLoading ? <SkeletonRows label={t('common.loading')} /> : !reach ? null : reach.ok ? (
          <ul className="automation__issues">{reach.modules.map((name) => <li key={name} dir="ltr">{name}</li>)}</ul>
        ) : (
          // What the server did not answer is said in words, never shown as an empty list: no modules and
          // "we could not read them" are different things, and only one of them is true here.
          <p className="archive-hint">{reach.message}</p>
        )}
      </Card>
      <NavisionRecordView
      data={records.data} q={q} setQ={setQ} editing={editing} setEditing={setEditing}
      draft={draft} setDraft={setDraft} notice={notice}
      startEdit={(key: string, fields: {[key: string]: string}) => { setEditing(key); setDraft({ ...fields }); setNotice(null); }}
        write={write}
      />
    </>
  );
}
