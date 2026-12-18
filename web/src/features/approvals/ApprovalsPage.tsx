import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CheckCircle2, Check, List, Columns3, Plus, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Avatar, Badge, Button, Card, Dialog, EmptyState, SkeletonRows, useToast } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { api, fetchBlobUrl } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { appLocale, formatAmount } from '../../shared/format';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import type { DocumentListItem } from '../../shared/api/types';
import { DocumentTable } from '../documents/DocumentTable';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '../documents/SignaturePad';
import './ApprovalsPage.css';

function StepDots({ step, total }: { step: number | null; total: number }) {
  const current = step ?? 0;
  return (
    <div className="kanban-card__dots" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`dot${i < current - 1 ? ' dot--done' : i === current - 1 ? ' dot--now' : ''}`}>
          {i < current - 1 ? <Check size={9} /> : null}
        </span>
      ))}
    </div>
  );
}

function DocCard({ doc, stageTotal, typeName }: { doc: DocumentListItem; stageTotal: number; typeName: (code: string) => string }) {
  const { t, i18n } = useTranslation();
  return (
    <article className="kanban-card">
      <div className="kanban-card__head">
        <Avatar name={doc.creatorName} userId={doc.creatorUserId} hasPhoto={doc.creatorHasAvatar} />
        <div className="kanban-card__meta">
          <div className="kanban-card__title" title={doc.summary}>{doc.summary}</div>
          <div className="kanban-card__sub">
            {typeName(doc.typeCode)}
            {doc.number ? (
              <>
                {' · '}
                <Link to={`/documents/${doc.id}`} className="doc-number-link">{doc.number}</Link>
              </>
            ) : ''}
          </div>
        </div>
      </div>
      <StepDots step={doc.currentStep} total={doc.stepTotal ?? stageTotal} />
      <div className="kanban-card__count">
        {t('approvals.stepOf', { n: doc.currentStep ?? 0, total: doc.stepTotal ?? stageTotal })}
        {doc.amount ? ` · ${formatAmount(doc.amount, doc.currency ?? null, appLocale(i18n.language))}` : ''}
      </div>
      <StepAge item={doc} />
      <Link to={`/documents/${doc.id}`} className="kanban-card__action">
        <Check size={14} />
        {t('approvals.open')}
      </Link>
    </article>
  );
}

function fmtAge(hours: number): string {
  if (hours < 1) return '<1h';
  if (hours < 48) return `${Math.floor(hours)}h`;
  return `${Math.floor(hours / 24)}d`;
}

/** Waiting-time chip on kanban cards; turns red once the step's SLA is exceeded. A stage that carries its own deadline counts to that date. */
function StepAge({ item }: { item: DocumentListItem }) {
  const { t } = useTranslation();
  if (item.deadlineDueAt) {
    const leftH = (new Date(item.deadlineDueAt).getTime() - Date.now()) / 3_600_000;
    return (
      <div className={`kanban-card__age${leftH < 0 ? ' kanban-card__age--over' : ''}`}>
        {leftH < 0 ? t('approvals.pastDue', { age: fmtAge(-leftH) }) : t('approvals.dueIn', { age: fmtAge(leftH) })}
      </div>
    );
  }
  if (!item.stepAssignedAt || item.stepSlaHours === null) return null;
  const ageH = (Date.now() - new Date(item.stepAssignedAt).getTime()) / 3_600_000;
  const overdue = ageH > item.stepSlaHours;
  return (
    <div className={`kanban-card__age${overdue ? ' kanban-card__age--over' : ''}`}>
      {overdue ? t('approvals.overdue', { age: fmtAge(ageH) }) : t('approvals.waiting', { age: fmtAge(ageH) })}
    </div>
  );
}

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
      {relayDocs.length > 0 && (
        <Card className="approvals-relay">
          <div className="approvals-relay__head">
            <RotateCcw size={15} />
            <strong>{t('approvals.returnedToRelay')}</strong>
            <Badge tone="warning">{relayDocs.length}</Badge>
          </div>
          <p className="approvals-relay__note">{t('approvals.returnedToRelayNote')}</p>
          <ul className="approvals-relay__list">
            {relayDocs.map((d) => (
              <li key={d.id}>
                <Link to={`/documents/${d.id}`} className="doc-number-link">{d.number ?? t('approvals.noNumberYet')}</Link>
                <span>{d.summary}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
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
      {view === 'list' ? (
        <Card flush>
          {inbox.isLoading ? (
            <SkeletonRows label={t('common.loading')} />
          ) : inbox.isError ? (
            <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void inbox.refetch()}>{t('common.retry')}</Button>} />
          ) : (
            <>
              {selected.size > 0 && (
                <div className="bulkbar">
                  <span>{t('approvals.selected', { count: selected.size })}</span>
                  <Button loading={checkingSignature} onClick={() => void openBulkApprove()}>{t('approvals.approveSelected')}</Button>
                  <Button variant="ghost" onClick={() => setSelected(new Set())}>{t('approvals.clearSelection')}</Button>
                </div>
              )}
              <DocumentTable
                data={inbox.data!}
                emptyTitle={t('approvals.empty')}
                onPage={(p) => setParams(new URLSearchParams({ view: 'list', page: String(p) }))}
                {...(can('approvals.bulkApprove') ? { selection: { selected, onToggle: toggle, onToggleAll: toggleAll } } : {})}
              />
            </>
          )}
        </Card>
      ) : (
        <div className="kanban">
          {STAGE_ROLES.map((role, i) => {
            const stage = i + 1;
            const docs = byStage.get(stage) ?? [];
            return (
              <section key={role} className="kanban-col">
                <header className="kanban-col__head">
                  <span className="kanban-col__num">{stage}</span>
                  <span className="kanban-col__name">{t(`roles.${role}`)}</span>
                  {pipeline.isSuccess && <span className="kanban-col__count">{docs.length}</span>}
                </header>
                <div className="kanban-col__body">
                  {pipeline.isLoading ? (
                    <SkeletonRows rows={1} label={t('common.loading')} />
                  ) : pipeline.isError ? (
                    <button type="button" onClick={() => void pipeline.refetch()}>{t('common.retry')}</button>
                  ) : docs.length === 0 ? (
                    <div className="kanban-col__empty">{t('approvals.noDocs')}</div>
                  ) : (
                    docs.map((d) => <DocCard key={d.id} doc={d} stageTotal={STAGE_ROLES.length} typeName={typeName} />)
                  )}
                </div>
              </section>
            );
          })}
          <section className="kanban-col kanban-col--final">
            <header className="kanban-col__head">
              <span className="kanban-col__num kanban-col__num--done">
                <CheckCircle2 size={14} />
              </span>
              <span className="kanban-col__name">{t('status.APPROVED')}</span>
              {approved.isSuccess && <span className="kanban-col__count">{approved.data.total}</span>}
            </header>
            <div className="kanban-col__body">
              <Badge tone="success">{t('approvals.readyToPay')}</Badge>
              <p className="kanban-col__note">{t('approvals.finalNote')}</p>
              <Link to="/documents/all?status=APPROVED" className="kanban-card__action kanban-card__action--ghost">
                <Plus size={14} />
                {t('approvals.viewApproved')}
              </Link>
            </div>
          </section>
        </div>
      )}
      {promptSignature && (
        <Dialog
          title={t('approvals.bulkNeedsSignatureTitle')}
          onClose={() => setPromptSignature(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setPromptSignature(false)}>{t('common.cancel')}</Button>
              <Button disabled={!signatureDraft} loading={saveSignature.isPending} onClick={() => saveSignature.mutate()}>
                {t('account.signatureSave')}
              </Button>
            </>
          }
        >
          <p>{t('approvals.bulkNeedsSignature')}</p>
          <SignaturePad value={signatureDraft} onChange={setSignatureDraft} maxBytes={DEFAULT_SIGNATURE_MAX_BYTES} />
          <p className="bulkbar__sign">
            {t('approvals.bulkSignatureManage')}{' '}
            <Link to="/settings/signatures">{t('nav.signatures')}</Link>
          </p>
        </Dialog>
      )}
      {confirmBulk && (
        <Dialog
          title={t('approvals.bulkTitle', { count: selected.size })}
          onClose={() => setConfirmBulk(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setConfirmBulk(false)}>{t('common.cancel')}</Button>
              <Button
                loading={bulk.isPending}
                onClick={() => {
                  const items = (inbox.data?.items ?? []).filter((d) => selected.has(d.id));
                  setConfirmBulk(false);
                  bulk.mutate(items);
                }}
              >
                {t('approvals.approveSelected')}
              </Button>
            </>
          }
        >
          <p>{t('approvals.bulkBody', { count: selected.size })}</p>
          <p className="bulkbar__sign">{t('approvals.bulkSignature', { count: selected.size })}</p>
          <ul className="bulkbar__list">
            {(inbox.data?.items ?? [])
              .filter((d) => selected.has(d.id))
              .map((d) => (
                <li key={d.id}>
                  <span className="bulkbar__num">{d.number ?? t('approvals.noNumberYet')}</span>
                  <span className="bulkbar__summary">{d.summary}</span>
                </li>
              ))}
          </ul>
        </Dialog>
      )}
    </>
  );
}
