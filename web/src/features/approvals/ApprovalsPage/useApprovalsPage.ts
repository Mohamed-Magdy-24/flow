import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { queries } from '../../../shared/api/queries';
import { useAuth } from '../../../shared/auth/AuthContext';
import { groupPipelineByStage } from './approvalsPipeline';
import { initialApprovalsUi, type ApprovalsUiState } from './approvalsPageState';
import { useBulkApproval } from './useBulkApproval';

/** All approvals-page state, queries and mutations; the page component only renders this model. */
export function useApprovalsPage() {
  const { t, i18n } = useTranslation();
  const { activeSite, profile, can, hasRole } = useAuth();
  const [ui, setUi] = useState<ApprovalsUiState>(initialApprovalsUi);
  const [params, setParams] = useSearchParams();
  const patch = useCallback((part: Partial<ApprovalsUiState>) => setUi((prev) => ({ ...prev, ...part })), []);

  const { bulk, saveSignature, openBulkApprove } = useBulkApproval(ui, patch);

  const toggle = useCallback((id: string) => setUi((prev) => {
    const selected = new Set(prev.selected);
    if (selected.has(id)) selected.delete(id); else selected.add(id);
    return { ...prev, selected };
  }), []);
  const toggleAll = useCallback((ids: string[], on: boolean) => setUi((prev) => {
    const selected = new Set(prev.selected);
    for (const id of ids) { if (on) selected.add(id); else selected.delete(id); }
    return { ...prev, selected };
  }), []);

  const view = params.get('view') ?? 'pipeline';
  const inbox = useQuery({ queryKey: ['inbox', params.toString(), activeSite], queryFn: () => queries.inbox(params, activeSite) });
  // A paper returned to the Accounts Admin waits on a person, not on an approval step, so it has no column
  // in the pipeline. It is shown here whatever view is open; otherwise the only way to reach it is its URL.
  const relay = useQuery({
    queryKey: ['approvals-relay', activeSite],
    queryFn: () => queries.documents(new URLSearchParams({ status: 'RETURNED_TO_ADMIN', scope: 'visible', page: '1', page_size: '10' }), activeSite),
    enabled: hasRole('accounts_admin'),
  });
  const pipeline = useQuery({
    queryKey: ['pipeline', activeSite],
    queryFn: () => queries.documents(new URLSearchParams({ status: 'IN_REVIEW', scope: 'visible', page: '1', page_size: '100' }), activeSite),
    enabled: view === 'pipeline',
  });
  const approved = useQuery({
    queryKey: ['pipeline-approved', activeSite],
    queryFn: () => queries.documents(new URLSearchParams({ status: 'APPROVED', scope: 'visible', page: '1', page_size: '1' }), activeSite),
    enabled: view === 'pipeline',
  });
  // The card's type reads as the type's own name, never as an i18n key for a type nobody translated.
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types });
  const typeName = useCallback((code: string) => {
    const found = types.data?.items.find((x) => x.code === code);
    const name = found ? (i18n.language === 'ar' ? found.nameAr : found.nameEn) : code;
    return t(`docTypes.${code}`, { defaultValue: name });
  }, [types.data, i18n.language, t]);

  const byStage = useMemo(() => groupPipelineByStage(pipeline.data?.items ?? []), [pipeline.data]);
  const selectedDocs = useMemo(
    () => (inbox.data?.items ?? []).filter((doc) => ui.selected.has(doc.id)),
    [inbox.data, ui.selected],
  );

  return {
    t, can, stageRoles: profile?.catalog?.stageRoles ?? [], ui, patch, view, setParams,
    inbox, relayDocs: relay.data?.items ?? [], pipeline, approved, byStage, typeName,
    bulk, saveSignature, openBulkApprove, toggle, toggleAll, selectedDocs,
  };
}
