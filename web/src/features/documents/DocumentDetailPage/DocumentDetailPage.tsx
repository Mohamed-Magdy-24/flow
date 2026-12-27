import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, EmptyState, SkeletonRows, Textarea } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { FieldDefinition } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { DocumentActionDialogs } from './DocumentActionDialogs';
import { DocumentDetailPanels } from './DocumentDetailPanels';
import { DocumentHeaderActions, DocumentStatusSummary } from './DocumentHeaderActions';
import { useDocumentDetailMutations, type DocumentDetailUiState } from './useDocumentDetailMutations';
import { isDocumentInReview } from '../documentStatusView';
import { COMMENT_MIN } from './CommentMin';
import { COMMENT_MAX } from './CommentMax';

const initialUi: DocumentDetailUiState = {
  person: '', glassReason: '', tab: 'details', dialog: null,
  text: '', refText: '', signature: null, connectionId: '',
};

function BreakGlassCard({ reason, pending, onReason, onOpen }: {
  reason: string; pending: boolean; onReason: (reason: string) => void; onOpen: () => void;
}) {
  const { t } = useTranslation();
  return <Card>
    <h3 className="card__title">{t('granular.glassTitle')}</h3>
    <p style={{ color: 'var(--color-text-muted)' }}>{t('granular.glassBody')}</p>
    <Textarea label={t('granular.reason')} hint={t('granular.reasonHint')} value={reason} onChange={(e) => onReason(e.target.value)} maxLength={1000} />
    <div style={{ marginBlockStart: 'var(--space-3)' }}>
      <Button variant="danger" disabled={reason.trim().length < 10} loading={pending} onClick={onOpen}>{t('granular.glassOpen')}</Button>
    </div>
  </Card>;
}

export function DocumentDetailPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const apiError = useApiError();
  const [ui, setUi] = useState<DocumentDetailUiState>(initialUi);
  const patch = (part: Partial<DocumentDetailUiState>) => setUi((prev) => ({ ...prev, ...part }));

  // Live: while the paper is walking its cycle, re-read it every few seconds so the matrix,
  // percentages, network and stage cards move the moment a real transition happens - whoever
  // took the decision, on whichever screen. A settled paper stops polling.
  const query = useQuery({
    queryKey: ['document', id],
    queryFn: () => queries.detail(id),
    refetchInterval: (q) => (isDocumentInReview(q.state.data?.status) ? 5_000 : false),
  });
  const doc = query.data;
  // The type's own field list, so the Details tab labels each value with the field's name.
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types });
  // The paper carries its own field definitions; the type list is only a fallback while it loads.
  const typeFields = types.data?.items.find((item) => item.code === doc?.typeCode)?.formSchema.fields ?? [];
  const fields: FieldDefinition[] = doc?.fields ?? typeFields.map((field) => ({ ...field, labelKey: field.labelKey ?? `custom.${field.key}`, labelEn: field.labelEn ?? null, labelAr: field.labelAr ?? null, options: field.options ?? [] }));

  const mutations = useDocumentDetailMutations({
    id, doc, signature: ui.signature, person: ui.person,
    connectionId: ui.connectionId, glassReason: ui.glassReason, patch,
  });

  if (query.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (query.isError || !doc) {
    return (
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        <EmptyState tone="error" title={apiError(query.error)} action={<Link className="btn btn--secondary" to="/documents">{t('nav.myDocuments')}</Link>} />
        {can('security.breakGlass') && (
          <BreakGlassCard reason={ui.glassReason} pending={mutations.glass.isPending}
            onReason={(glassReason) => patch({ glassReason })} onOpen={() => mutations.glass.mutate()} />
        )}
      </div>
    );
  }

  const commentOk = ui.text.trim().length >= COMMENT_MIN && ui.text.trim().length <= COMMENT_MAX;
  const close = () => patch({ dialog: null, text: '', refText: '', signature: null });
  return (
    <>
      <DocumentHeaderActions
        id={id} doc={doc} can={can} runPending={mutations.run.isPending} archivePending={mutations.archiveNow.isPending}
        onRun={(action) => mutations.run.mutate({ action })} onDialog={(dialog) => {
          patch(dialog === 'forward' || dialog === 'reassign' ? { dialog, person: '' } : { dialog });
        }} onArchive={() => mutations.archiveNow.mutate()}
        onOpenConnection={() => patch({ connectionId: doc.connections.length === 1 ? doc.connections[0]!.id : '', dialog: 'send' })}
      />
      <DocumentStatusSummary doc={doc} lang={i18n.language} />
      <DocumentDetailPanels doc={doc} id={id} tab={ui.tab} setTab={(tab) => patch({ tab })} lang={i18n.language} fields={fields} typeFields={typeFields} can={can} />

      <DocumentActionDialogs
        doc={doc} dialog={ui.dialog} close={close} commentOk={commentOk}
        person={ui.person} setPerson={(person) => patch({ person })}
        text={ui.text} setText={(text) => patch({ text })}
        refText={ui.refText} setRefText={(refText) => patch({ refText })}
        signature={ui.signature} setSignature={(signature) => patch({ signature })}
        connectionId={ui.connectionId} setConnectionId={(connectionId) => patch({ connectionId })}
        lang={i18n.language} runPending={mutations.run.isPending} approvePending={mutations.approve.isPending} forwardPending={mutations.forward.isPending}
        reassignPending={mutations.reassign.isPending} removePending={mutations.remove.isPending} sendPending={mutations.send.isPending}
        run={(action, body) => mutations.run.mutate({ action, body })} onApprove={() => mutations.approve.mutate()} onForward={() => mutations.forward.mutate()}
        onReassign={() => mutations.reassign.mutate()} onRemove={() => mutations.remove.mutate()} onSend={() => mutations.send.mutate()}
      />
    </>
  );
}
