import { iso } from '../../../shared/bidi';
import { PaperCard } from '../../tracking/PaperCard';
import { MovementsCard } from '../../tracking/MovementsCard';
import { FlowView } from '.././FlowView';
import { CycleMap } from '.././CycleMap';
import { LiveCycleGraph } from '.././LiveCycleGraph';
import { FieldsNotShared } from '.././FieldsNotShared';
import { LinkedPapersCard } from '.././LinkedPapersCard';
import { useWaited } from '../../tracking/TrackingPage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useAuth } from '../../../shared/auth/AuthContext';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, SkeletonRows, Table, Tabs, Textarea, useToast, type Column } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api, ApiError, downloadFile, fetchBlobUrl } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail, DocumentStatusEntry, FieldDefinition } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { appLocale, formatAmount } from '../../../shared/format';
import { DateFieldValue, DateText } from '../../../shared/DateText';
import { Badge } from '../../../design-system/components';
import { StatusBadge } from '.././StatusBadge';
import { Avatar } from '../../../design-system/components/Avatar/Avatar';
import '.././DocumentDetailPage.css';
import { AttachmentsPanel } from '.././AttachmentsPanel';
import { ChatPanel } from '.././ChatPanel';
import { PersonSelect } from '.././PersonSelect';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '.././SignaturePad';
import { OpenReceiptsCard } from '.././OpenReceiptsCard';
import { ReferencesCard, SystemUpdates } from '.././ReferenceCard';
import { Dialogs } from './part_0';
import { COMMENT_MIN } from './part_1';
import { COMMENT_MAX } from './part_2';
import { Details } from './part_4';
import { WhereNow } from './part_5';
import { TrailCard } from './part_6';
import { ArchiveLinks } from './part_7';
import { Timeline } from './part_8';
import { SavedSignature } from './part_10';
import { Handover } from './part_11';

export function DocumentDetailPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const [person, setPerson] = useState('');
  const [glassReason, setGlassReason] = useState('');
  const navigate = useNavigate();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('details');
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [text, setText] = useState('');
  const [refText, setRefText] = useState('');
  const [signature, setSignature] = useState<SignatureValue | null>(null);
  const [connectionId, setConnectionId] = useState('');

  // Sending the paper through a connection: it travels on that person's account, and the call records
  // both names. The control only exists when the paper carries a connection this account can use.
  const send = useMutation({
    mutationFn: () => queries.sendThroughConnection(id, connectionId),
    onSuccess: async () => {
      setDialog(null);
      setConnectionId('');
      toast('success', t('integrations.sent'));
      await queryClient.invalidateQueries({ queryKey: ['document', id] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  // Live: while the paper is walking its cycle, re-read it every few seconds so the matrix,
  // percentages, network and stage cards move the moment a real transition happens - whoever
  // took the decision, on whichever screen. A settled paper stops polling.
  const query = useQuery({
    queryKey: ['document', id],
    queryFn: () => queries.detail(id),
    refetchInterval: (q) => (q.state.data?.status === 'IN_REVIEW' ? 5_000 : false),
  });
  const doc = query.data;
  // The type's own field list, so the Details tab labels each value with the field's name.
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types });
  // The paper carries its own field definitions; the type list is only a fallback while it loads.
  const fields: FieldDefinition[] = doc?.fields ?? (types.data?.items.find((x) => x.code === doc?.typeCode)?.formSchema.fields ?? []).map((f) => ({ ...f, labelKey: f.labelKey ?? `custom.${f.key}`, labelEn: f.labelEn ?? null, labelAr: f.labelAr ?? null, options: f.options ?? [] }));

  const run = useMutation({
    mutationFn: ({ action, body }: { action: string; body?: Record<string, unknown> }) =>
      api(`/documents/${id}/${action}`, { method: 'POST', body: { version: doc!.version, ...body } }),
    onSuccess: async () => {
      setDialog(null);
      setText('');
      setRefText('');
      setSignature(null);
      toast('success', t('actions.done'));
      await queryClient.invalidateQueries();
    },
    onError: async (err) => {
      toast('error', apiError(err));
      if (err instanceof ApiError && err.code === 'conflict') await queryClient.invalidateQueries({ queryKey: ['document', id] });
    },
  });

  // Approving with the account's own signature: a signature drawn or extracted here is added to
  // the account and made active first, so it signs this approval and every one after it.
  const approve = useMutation({
    mutationFn: async () => {
      if (signature && !doc!.signatureOnFile) await queries.addMySignature({ ...signature, activate: true });
      return api(`/documents/${id}/approve`, { method: 'POST', body: { version: doc!.version } });
    },
    onSuccess: async () => {
      setDialog(null);
      setSignature(null);
      toast('success', t('actions.done'));
      await queryClient.invalidateQueries();
    },
    onError: async (err) => {
      toast('error', apiError(err));
      if (err instanceof ApiError && err.code === 'conflict') await queryClient.invalidateQueries({ queryKey: ['document', id] });
    },
  });

  const forward = useMutation({
    mutationFn: () => api(`/documents/${id}/forward`, { method: 'POST', body: { userId: person } }),
    onSuccess: () => { setDialog(null); setPerson(''); toast('success', t('granular.forwarded')); },
    onError: (e) => toast('error', apiError(e)),
  });
  const reassign = useMutation({
    mutationFn: () => api(`/documents/${id}/reassign`, { method: 'POST', body: { version: doc!.version, userId: person } }),
    onSuccess: async () => { setDialog(null); setPerson(''); toast('success', t('granular.reassigned')); await queryClient.invalidateQueries(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const remove = useMutation({
    mutationFn: () => api(`/documents/${id}?version=${doc!.version}`, { method: 'DELETE' }),
    onSuccess: async () => { toast('success', t('granular.deleted')); await queryClient.invalidateQueries(); navigate('/documents'); },
    onError: (e) => toast('error', apiError(e)),
  });
  const glass = useMutation({
    mutationFn: () => api<DocumentDetail>(`/documents/${id}/break-glass`, { method: 'POST', body: { reason: glassReason.trim() } }),
    onSuccess: (d) => { queryClient.setQueryData(['document', id], d); setGlassReason(''); toast('success', t('granular.glassOpened')); },
    onError: (e) => toast('error', apiError(e)),
  });

  // CFO and GM only: file this approved or paid document into the archive now (same record the automatic rule makes).
  const archiveNow = useMutation({
    mutationFn: () => queries.archiveFileNow(id),
    onSuccess: async (r) => {
      toast('success', t(r.filed ? 'archive.filedNow' : 'archive.alreadyFiled'));
      await queryClient.invalidateQueries({ queryKey: ['archive'] });
      await queryClient.invalidateQueries({ queryKey: ['archive-by-document', id] });
    },
    onError: (err) => toast('error', apiError(err)),
  });

  if (query.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (query.isError || !doc) {
    return (
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        <EmptyState tone="error" title={apiError(query.error)} action={<Link className="btn btn--secondary" to="/documents">{t('nav.myDocuments')}</Link>} />
        {can('security.breakGlass') && (
          <Card>
            <h3 className="card__title">{t('granular.glassTitle')}</h3>
            <p style={{ color: 'var(--color-text-muted)' }}>{t('granular.glassBody')}</p>
            <Textarea label={t('granular.reason')} hint={t('granular.reasonHint')} value={glassReason} onChange={(e) => setGlassReason(e.target.value)} maxLength={1000} />
            <div style={{ marginBlockStart: 'var(--space-3)' }}>
              <Button variant="danger" disabled={glassReason.trim().length < 10} loading={glass.isPending} onClick={() => glass.mutate()}>{t('granular.glassOpen')}</Button>
            </div>
          </Card>
        )}
      </div>
    );
  }

  const commentOk = text.trim().length >= COMMENT_MIN && text.trim().length <= COMMENT_MAX;
  const close = () => { setDialog(null); setText(''); setRefText(''); setSignature(null); };
  /** The words come from the type's own status list; the state machine only decides the tone. */
  const statusLabel = (entry: DocumentStatusEntry | null): string | undefined => {
    if (!entry) return undefined;
    const preferred = i18n.language === 'ar' ? entry.nameAr ?? entry.nameEn : entry.nameEn ?? entry.nameAr;
    if (preferred) return preferred;
    return entry.kind === 'stage' && entry.stepNo !== null ? t('docadmin.stage', { n: entry.stepNo }) : t(`status.${entry.code}`, { defaultValue: entry.code });
  };

  return (
    <>
      <PageHeader
        title={doc.number ?? t('common.draftNumber')}
        subtitle={`${t(`docTypes.${doc.typeCode}`, { defaultValue: doc.typeCode })} · ${t('detail.createdBy', { name: doc.creatorName })} · ${t('detail.revision', { revision: doc.revision })}`}
        actions={
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => navigate(`/documents/new?from=${id}`)}>{t('actions.duplicate')}</Button>
            {doc.actions.edit && <Button variant="secondary" onClick={() => navigate(`/documents/${id}/edit`)}>{t('actions.edit')}</Button>}
            {doc.actions.submit && <Button loading={run.isPending} onClick={() => run.mutate({ action: 'submit' })}>{t('actions.submit')}</Button>}
            {doc.actions.withdraw && <Button variant="danger" onClick={() => setDialog('withdraw')}>{t('actions.withdraw')}</Button>}
            {doc.actions.forward && <Button variant="secondary" onClick={() => { setPerson(''); setDialog('forward'); }}>{t('granular.forward')}</Button>}
            {doc.actions.reassign && <Button variant="secondary" onClick={() => { setPerson(''); setDialog('reassign'); }}>{t('granular.reassign')}</Button>}
            {doc.actions.delete && <Button variant="danger" onClick={() => setDialog('delete')}>{t('granular.deleteDraft')}</Button>}
            {doc.actions.cancel && <Button variant="danger" onClick={() => setDialog('cancel')}>{t('actions.cancel')}</Button>}
            {doc.actions.return && <Button variant="secondary" onClick={() => setDialog('return')}>{t('actions.return')}</Button>}
            {doc.actions.receive && <Button variant="secondary" loading={run.isPending} onClick={() => run.mutate({ action: 'receive' })}>{t('actions.receive')}</Button>}
            {doc.actions.approve && <Button onClick={() => setDialog('approve')}>{t('actions.approve')}</Button>}
            {doc.actions.relay && <Button onClick={() => setDialog('relay')}>{t('actions.relay')}</Button>}
            {doc.actions.purchase && <Button onClick={() => setDialog('purchase')}>{t('actions.purchase')}</Button>}
            {doc.actions.pay && <Button onClick={() => setDialog('pay')}>{t('actions.pay')}</Button>}
            {can('archiveManage') && (doc.status === 'APPROVED' || doc.status === 'PAID') && (
              <Button variant="secondary" loading={archiveNow.isPending} onClick={() => archiveNow.mutate()}>{t('archive.fileNow')}</Button>
            )}
            {doc.connections.length > 0 && (
              <Button variant="secondary" onClick={() => { setConnectionId(doc.connections.length === 1 ? doc.connections[0]!.id : ''); setDialog('send'); }}>{t('integrations.send')}</Button>
            )}
            {can('etaInvoice') && <Button variant="secondary" onClick={() => navigate(`/documents/${id}/eta`)}>{t('eta.openOnPaper')}</Button>}
            {doc.actions.exportPdf !== false && <Button variant="secondary" onClick={() => void downloadFile(`/documents/${id}/pdf?lang=${i18n.language === 'ar' ? 'ar' : 'en'}`, `${doc.number ?? id}.pdf`).catch((e) => toast('error', apiError(e)))}>{t('actions.exportPdf')}</Button>}
            {doc.actions.print === true && <Button variant="secondary" onClick={() => navigate(`/documents/${id}/print`)}>{t('print.button')}</Button>}
            <Button variant="secondary" onClick={() => void downloadFile(`/documents/${id}/pdf-form?mode=full`, `${doc.number ?? id}-full.pdf`).catch((e) => toast('error', apiError(e)))}>{t('pdfForm.printFull')}</Button>
            <Button variant="secondary" onClick={() => void downloadFile(`/documents/${id}/pdf-form?mode=inputs`, `${doc.number ?? id}-inputs.pdf`).catch((e) => toast('error', apiError(e)))}>{t('pdfForm.printInputs')}</Button>
          </div>
        }
      />
      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
        <StatusBadge status={doc.status} label={statusLabel(doc.currentStatus)} />
        {doc.stepRole && <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{t('detail.inStage', { step: doc.currentStep, role: t(`roles.${doc.stepRole}`) })}</span>}
        {doc.stepRole && doc.where && doc.where.holders.length > 0 && (
          <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{t('detail.withPeople', { names: doc.where.holders.map((h) => (h.onBehalfOfName ? `${iso(h.name)} (${t('detail.onBehalfOf', { name: iso(h.onBehalfOfName) })})` : iso(h.name))).join(t('detail.nameSep')) })}</span>
        )}
        {doc.status === 'RETURNED_TO_ADMIN' && <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{t('detail.waitingRelay')}</span>}
        {doc.deadline && doc.status === 'IN_REVIEW' && (
          <span style={{ color: doc.deadline.overdue ? 'var(--color-danger)' : 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
            {doc.deadline.overdue
              ? t('detail.stageOverdue', { hours: Math.abs(doc.deadline.hoursLeft) })
              : <Trans i18nKey="detail.stageDueAt" components={{ date: <DateText value={doc.deadline.dueAt} withTime /> }} />}
          </span>
        )}
        {doc.onBehalfOfName && <Badge tone="warning">{t('detail.actingOnBehalf', { name: doc.onBehalfOfName })}</Badge>}
      </div>
      {doc.returnedComment && (doc.status === 'RETURNED' || doc.status === 'RETURNED_TO_ADMIN' || doc.status === 'CANCELLED') && (
        <Card role="note" style={{ borderColor: 'var(--color-warning)' }}>
          <h3 className="card__title">{doc.status === 'CANCELLED' ? t('actions.cancelReason') : t('detail.returnedBanner')}</h3>
          <p style={{ whiteSpace: 'pre-wrap' }}>{doc.returnedComment}</p>
          {doc.deadline?.kind === 'resubmit' && (
            <p style={{ color: doc.deadline.overdue ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
              {doc.deadline.overdue
                ? t('detail.returnOverdue', { hours: Math.abs(doc.deadline.hoursLeft) })
                : <Trans i18nKey="detail.returnDueAt" components={{ date: <DateText value={doc.deadline.dueAt} withTime /> }} />}
            </p>
          )}
        </Card>
      )}
      <Tabs
        active={tab}
        onChange={setTab}
        items={[
          { id: 'flow', label: t('detail.tabs.flow') },
          { id: 'details', label: t('detail.tabs.details') },
          { id: 'attachments', label: t('detail.tabs.attachments') },
          ...(doc.actions.chat === false ? [] : [{ id: 'chat', label: t('detail.tabs.chat') }]),
          { id: 'timeline', label: t('detail.tabs.timeline') },
          { id: 'handover', label: t('detail.tabs.handover') },
        ]}
      />
      {tab === 'flow' && (
        <>
          <LiveCycleGraph doc={doc} />
          <CycleMap doc={doc} />
          <FlowView doc={doc} lang={i18n.language} />
        </>
      )}
      {tab === 'details' && <Details doc={doc} lang={i18n.language} fields={fields} allFields={(types.data?.items.find((x) => x.code === doc.typeCode)?.formSchema.fields ?? []).map((f) => ({ ...f, labelKey: f.labelKey ?? `custom.${f.key}`, labelEn: f.labelEn ?? null, labelAr: f.labelAr ?? null, options: f.options ?? [] }))} />}
      {tab === 'details' && doc.references.length > 0 && <ReferencesCard doc={doc} lang={i18n.language} />}
      {tab === 'details' && <LinkedPapersCard documentId={doc.id} />}
      {tab === 'details' && doc.where && <WhereNow where={doc.where} />}
      {tab === 'details' && can('documents.openReceipts') && <OpenReceiptsCard documentId={doc.id} />}
      {tab === 'details' && (can('tracking') || can('tracking.transfer')) && <PaperCard documentId={doc.id} />}
      {tab === 'details' && can('tracking') && <MovementsCard documentId={doc.id} lang={i18n.language} />}
      {tab === 'details' && can('tracking') && <TrailCard documentId={doc.id} />}
      {tab === 'details' && can('archive') && <ArchiveLinks documentId={doc.id} />}
      {doc.actions.submit && (doc.minAttachments ?? 0) > 0 && <div className="field__hint" style={{ marginBlock: 'var(--space-2)' }}>{t('docadmin.attachmentsNeeded', { count: doc.minAttachments })}</div>}
      {tab === 'attachments' && <AttachmentsPanel documentId={id} slots={doc.attachmentSlots ?? []} />}
      {tab === 'chat' && doc.actions.chat !== false && <ChatPanel documentId={id} />}
      {tab === 'timeline' && doc.systemEvents.length > 0 && <SystemUpdates doc={doc} lang={i18n.language} />}
      {tab === 'timeline' && <Timeline doc={doc} />}
      {tab === 'handover' && <Handover doc={doc} />}

      {dialog === 'forward' && (
        <Dialog title={t('granular.forwardTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button disabled={!person} loading={forward.isPending} onClick={() => forward.mutate()}>{t('granular.forward')}</Button></>}>
          <p>{t('granular.forwardBody')}</p>
          <PersonSelect label={t('granular.person')} value={person} onChange={setPerson} />
        </Dialog>
      )}
      {dialog === 'reassign' && (
        <Dialog title={t('granular.reassignTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button disabled={!person} loading={reassign.isPending} onClick={() => reassign.mutate()}>{t('granular.reassign')}</Button></>}>
          <p>{t('granular.reassignBody')}</p>
          <PersonSelect label={t('granular.person')} value={person} onChange={setPerson} />
        </Dialog>
      )}
      {dialog === 'delete' && (
        <Dialog title={t('granular.deleteTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>{t('granular.deleteDraft')}</Button></>}>
          <p>{t('granular.deleteBody')}</p>
        </Dialog>
      )}
      {dialog === 'approve' && (
        <Dialog
          title={t('actions.approveTitle')}
          onClose={close}
          actions={
            <>
              <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
              <Button
                disabled={doc.signatureRequired && !doc.signatureOnFile && !signature}
                loading={approve.isPending}
                onClick={() => approve.mutate()}
              >
                {t('actions.approve')}
              </Button>
            </>
          }
        >
          <p>{doc.signatureRequired && !doc.signatureOnFile ? t('actions.approveNeedsSignature') : t('actions.approveBody')}</p>
          {doc.signatureOnFile ? (
            <SavedSignature />
          ) : (
            <>
              <SignaturePad value={signature} onChange={setSignature} maxBytes={DEFAULT_SIGNATURE_MAX_BYTES} />
              <p className="detail-signature__hint">{t('actions.signatureSaveFirst')}</p>
            </>
          )}
        </Dialog>
      )}
      {dialog === 'withdraw' && (
        <Dialog title={t('actions.withdrawTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button variant="danger" loading={run.isPending} onClick={() => run.mutate({ action: 'withdraw' })}>{t('actions.withdraw')}</Button></>}>
          <p>{t('actions.withdrawBody')}</p>
        </Dialog>
      )}
      {dialog === 'return' && (
        <Dialog
          title={t('actions.returnTitle')}
          onClose={close}
          actions={
            <>
              <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
              <Button variant="secondary" disabled={!commentOk} loading={run.isPending} onClick={() => run.mutate({ action: 'return', body: { comment: text.trim(), to: 'creator' } })}>{t('actions.returnToWriter')}</Button>
              <Button variant="secondary" disabled={!commentOk} loading={run.isPending} onClick={() => run.mutate({ action: 'return', body: { comment: text.trim(), to: 'accounts_admin' } })}>{t('actions.sendToAdmin')}</Button>
            </>
          }
        >
          <p>{t('actions.returnBody')}</p>
          <Textarea label={t('actions.returnComment')} hint={t('actions.returnHint')} value={text} onChange={(e) => setText(e.target.value)} maxLength={COMMENT_MAX} />
        </Dialog>
      )}
      {dialog === 'purchase' && (
        <Dialog title={t('actions.purchaseTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button loading={run.isPending} onClick={() => run.mutate({ action: 'purchase', body: text.trim() ? { note: text.trim() } : {} })}>{t('actions.purchase')}</Button></>}>
          <p>{t('actions.purchaseBody')}</p>
          <Textarea label={t('actions.purchaseNote')} hint={t('common.optional')} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
        </Dialog>
      )}
      {dialog === 'send' && (
        <Dialog
          title={t('integrations.sendTitle')}
          onClose={close}
          actions={
            <>
              <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
              <Button loading={send.isPending} disabled={!connectionId} onClick={() => send.mutate()}>{t('integrations.send')}</Button>
            </>
          }
        >
          <p>{t('integrations.sendBody')}</p>
          <ul className="detail-connections">
            {doc.connections.map((c) => (
              <li key={c.id}>
                <label className="detail-connections__row">
                  <input type="radio" name="connection" value={c.id} checked={connectionId === c.id} onChange={() => setConnectionId(c.id)} />
                  <span>{i18n.language === 'ar' ? c.nameAr : c.nameEn}</span>
                  <span className="detail-connections__owner">
                    {c.mine ? t('integrations.mineShort') : t('integrations.sendOwnedBy', { name: c.ownerName ?? c.sharedByName ?? '' })}
                  </span>
                  <Badge tone={c.health === 'healthy' ? 'success' : c.health === 'unhealthy' ? 'danger' : 'neutral'}>{t(`integrations.health.${c.health}`)}</Badge>
                </label>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
      {dialog === 'pay' && (
        <Dialog title={t('actions.payTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button disabled={refText.trim().length < 2 || refText.trim().length > 120} loading={run.isPending} onClick={() => run.mutate({ action: 'pay', body: { reference: refText.trim(), ...(text.trim() ? { note: text.trim() } : {}) } })}>{t('actions.pay')}</Button></>}>
          <p>{t('actions.payBody')}</p>
          <Textarea label={t('actions.payReference')} value={refText} onChange={(e) => setRefText(e.target.value)} maxLength={120} />
          <Textarea label={t('actions.payNote')} hint={t('common.optional')} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
        </Dialog>
      )}
      {dialog === 'cancel' && (
        <Dialog title={t('actions.cancelTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button variant="danger" disabled={!commentOk} loading={run.isPending} onClick={() => run.mutate({ action: 'cancel', body: { reason: text.trim() } })}>{t('actions.cancel')}</Button></>}>
          <p>{t('actions.cancelBody')}</p>
          <Textarea label={t('actions.cancelReason')} hint={t('actions.returnHint')} value={text} onChange={(e) => setText(e.target.value)} maxLength={COMMENT_MAX} />
        </Dialog>
      )}
      {dialog === 'relay' && (
        <Dialog title={t('actions.relayTitle')} onClose={close} actions={<><Button variant="ghost" onClick={close}>{t('common.cancel')}</Button><Button loading={run.isPending} onClick={() => run.mutate({ action: 'relay', body: text.trim() ? { note: text.trim() } : {} })}>{t('actions.relay')}</Button></>}>
          <Textarea label={t('actions.relayNote')} hint={t('common.optional')} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
        </Dialog>
      )}
    </>
  );
}
