import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { List, Columns3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, SkeletonRows, useToast } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { PageHeader } from '../../../layout/PageHeader';
import { api, fetchBlobUrl } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import type { DocumentListItem } from '../../../shared/api/types';
import type { SignatureValue } from '../../documents/SignaturePad';
import '.././ApprovalsPage.css';
import { ApprovalDialogs } from './part_5';
import { ApprovalInboxList, ApprovalKanban, ReturnedToRelay } from './part_6';

export function ApprovalsPage() {
  const { t, i18n } = useTranslation();
  const { activeSite, profile, can, hasRole } = useAuth();
  const STAGE_ROLES = profile?.catalog?.stageRoles ?? [];
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [promptSignature, setPromptSignature] = useState(false);
  const [signatureDraft, setSignatureDraft] = useState<SignatureValue | null>(null);
  const [checkingSignature, setCheckingSignature] = useState(false);
  const [params, setParams] = useSearchParams();

  const bulk = useMutation({
    mutationFn: async (items: DocumentListItem[]) => {
      const r = await api<{ results: { ok: boolean }[] }>('/documents/bulk-approve', { method: 'POST', body: { items: items.map((d) => ({ id: d.id, version: d.version })) } });
      const ok = r.results.filter((x) => x.ok).length;
      return { ok, failed: r.results.length - ok };
    },
    // A batch where nothing was decided comes back as a refusal: the screen says what to fix, in the
    // reader's language, instead of reporting a count with no reason.
    onError: (e) => toast('error', apiError(e)),
    onSuccess: async ({ ok, failed }) => {
      setSelected(new Set());
      if (ok > 0) toast('success', t('approvals.bulkDone', { count: ok }));
      if (failed > 0) toast('error', t('approvals.bulkFailed', { count: failed }));
      await queryClient.invalidateQueries();
    },
  });

  // Bulk approval stamps the account's active signature on every paper, so there has to be
  // one before the batch is confirmed. /me/signature serves the active signature's image;
  // no image means none is active yet.
  const mySignature = useQuery({
    queryKey: ['my-signature'],
    queryFn: () => fetchBlobUrl('/me/signature'),
    staleTime: 60_000,
    enabled: can('approvals.bulkApprove'),
  });
  const saveSignature = useMutation({
    mutationFn: () => queries.addMySignature({ ...signatureDraft!, activate: true }),
    onError: (e) => toast('error', apiError(e)),
    onSuccess: async () => {
      setSignatureDraft(null);
      setPromptSignature(false);
      toast('success', t('account.signatureSaved'));
      await queryClient.invalidateQueries({ queryKey: ['my-signature'] });
      await queryClient.invalidateQueries({ queryKey: ['my-signatures'] });
      await queryClient.invalidateQueries({ queryKey: ['document'] });
      setConfirmBulk(true);
    },
  });
  const openBulkApprove = async () => {
    setCheckingSignature(true);
    try {
      // Re-check rather than trust the cache: the active signature may have been removed
      // or changed since this page loaded.
      const current = await mySignature.refetch();
      if (current.data) {
        setConfirmBulk(true);
      } else {
        setSignatureDraft(null);
        setPromptSignature(true);
      }
    } catch (e) {
      toast('error', apiError(e));
    } finally {
      setCheckingSignature(false);
    }
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) { if (on) next.add(id); else next.delete(id); }
      return next;
    });
  const view = params.get('view') ?? 'pipeline';
  const inbox = useQuery({ queryKey: ['inbox', params.toString(), activeSite], queryFn: () => queries.inbox(params, activeSite) });
  // A paper returned to the Accounts Admin waits on a person, not on an approval step, so it has no column
  // in the pipeline. It is shown here whatever view is open; otherwise the only way to reach it is its URL.
  const relay = useQuery({
    queryKey: ['approvals-relay', activeSite],
    queryFn: () => queries.documents(new URLSearchParams({ status: 'RETURNED_TO_ADMIN', scope: 'visible', page: '1', page_size: '10' }), activeSite),
    enabled: hasRole('accounts_admin'),
  });
  const relayDocs = relay.data?.items ?? [];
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
  const typeName = (code: string) => {
    const found = types.data?.items.find((x) => x.code === code);
    const name = found ? (i18n.language === 'ar' ? found.nameAr : found.nameEn) : code;
    return t(`docTypes.${code}`, { defaultValue: name });
  };

  const setView = (v: string) => setParams(new URLSearchParams({ view: v }));
  const byStage = new Map<number, DocumentListItem[]>();
  for (const d of pipeline.data?.items ?? []) {
    const s = d.currentStep ?? 0;
    byStage.set(s, [...(byStage.get(s) ?? []), d]);
  }
  // longest-waiting card first inside every column
  for (const docs of byStage.values()) {
    docs.sort((a, b) => (a.stepAssignedAt ?? a.updatedAt).localeCompare(b.stepAssignedAt ?? b.updatedAt));
  }

  return (
    <>
      <FactoryScope />
      <PageHeader title={t('approvals.title')} subtitle={t('approvals.subtitle')} />
      {relayDocs.length > 0 && <ReturnedToRelay docs={relayDocs} />}
      <div className="viewtabs">
        <button type="button" className={`viewtabs__tab${view === 'pipeline' ? ' is-active' : ''}`} onClick={() => setView('pipeline')}>
          <Columns3 size={15} />
          {t('approvals.pipeline')}
        </button>
        <button type="button" className={`viewtabs__tab${view === 'list' ? ' is-active' : ''}`} onClick={() => setView('list')}>
          <List size={15} />
          {t('approvals.list')}
        </button>
      </div>
      {view === 'list' ? <ApprovalInboxList
        data={inbox.data}
        loading={inbox.isLoading}
        error={inbox.isError}
        selected={selected}
        bulkAllowed={can('approvals.bulkApprove')}
        checkingSignature={checkingSignature}
        onRetry={() => void inbox.refetch()}
        onPage={(page) => setParams(new URLSearchParams({ view: 'list', page: String(page) }))}
        onToggle={toggle}
        onToggleAll={toggleAll}
        onApprove={() => void openBulkApprove()}
        onClear={() => setSelected(new Set())}
      /> : <ApprovalKanban
        roles={STAGE_ROLES}
        byStage={byStage}
        loading={pipeline.isLoading}
        error={pipeline.isError}
        approvedTotal={approved.isSuccess ? approved.data.total : undefined}
        onRetry={() => void pipeline.refetch()}
        typeName={typeName}
      />}
      <ApprovalDialogs
        promptSignature={promptSignature}
        confirmBulk={confirmBulk}
        selectedCount={selected.size}
        signatureDraft={signatureDraft}
        selectedDocs={(inbox.data?.items ?? []).filter((doc) => selected.has(doc.id))}
        savingSignature={saveSignature.isPending}
        approvingBulk={bulk.isPending}
        onCloseSignature={() => setPromptSignature(false)}
        onCloseBulk={() => setConfirmBulk(false)}
        onSignatureChange={setSignatureDraft}
        onSaveSignature={() => saveSignature.mutate()}
        onApproveBulk={() => {
          const items = (inbox.data?.items ?? []).filter((doc) => selected.has(doc.id));
          setConfirmBulk(false);
          bulk.mutate(items);
        }}
      />
    </>
  );
}
