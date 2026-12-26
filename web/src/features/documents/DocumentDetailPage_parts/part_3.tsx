import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, EmptyState, SkeletonRows, Textarea } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail, FieldDefinition } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';

import '.././DocumentDetailPage.css';
import { DocumentActionDialogs } from './part_12';
import { DocumentDetailPanels } from './part_15';
import { DocumentHeaderActions, DocumentStatusSummary } from './part_13';
import { useDocumentDetailMutations } from './part_14';
import type { SignatureValue } from '.././SignaturePad';
import { Dialogs } from './part_0';
import { COMMENT_MIN } from './part_1';
import { COMMENT_MAX } from './part_2';
import { Details } from './part_4';

export function DocumentDetailPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const [person, setPerson] = useState('');
  const [glassReason, setGlassReason] = useState('');
  const apiError = useApiError();
  const [tab, setTab] = useState('details');
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [text, setText] = useState('');
  const [refText, setRefText] = useState('');
  const [signature, setSignature] = useState<SignatureValue | null>(null);
  const [connectionId, setConnectionId] = useState('');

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
  const typeFields = types.data?.items.find((item) => item.code === doc?.typeCode)?.formSchema.fields ?? [];
  const fields: FieldDefinition[] = doc?.fields ?? typeFields.map((field) => ({ ...field, labelKey: field.labelKey ?? `custom.${field.key}`, labelEn: field.labelEn ?? null, labelAr: field.labelAr ?? null, options: field.options ?? [] }));

  const mutations = useDocumentDetailMutations({ id, doc, signature, person, connectionId, glassReason, setDialog, setText, setRefText, setSignature, setPerson, setConnectionId, setGlassReason });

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
              <Button variant="danger" disabled={glassReason.trim().length < 10} loading={mutations.glass.isPending} onClick={() => mutations.glass.mutate()}>{t('granular.glassOpen')}</Button>
            </div>
          </Card>
        )}
      </div>
    );
  }

  const commentOk = text.trim().length >= COMMENT_MIN && text.trim().length <= COMMENT_MAX;
  const close = () => { setDialog(null); setText(''); setRefText(''); setSignature(null); };
  return (
    <>
      <DocumentHeaderActions
        id={id} doc={doc} can={can} runPending={mutations.run.isPending} archivePending={mutations.archiveNow.isPending}
        onRun={(action) => mutations.run.mutate({ action })} onDialog={(next) => {
          if (next === 'forward' || next === 'reassign') setPerson('');
          setDialog(next);
        }} onArchive={() => mutations.archiveNow.mutate()}
        onOpenConnection={() => { setConnectionId(doc.connections.length === 1 ? doc.connections[0]!.id : ''); setDialog('send'); }}
      />
      <DocumentStatusSummary doc={doc} lang={i18n.language} />
      <DocumentDetailPanels doc={doc} id={id} tab={tab} setTab={setTab} lang={i18n.language} fields={fields} typeFields={typeFields} can={can} />

      <DocumentActionDialogs
        doc={doc} dialog={dialog} close={close} commentOk={commentOk} person={person} setPerson={setPerson} text={text} setText={setText}
        refText={refText} setRefText={setRefText} signature={signature} setSignature={setSignature} connectionId={connectionId} setConnectionId={setConnectionId}
        lang={i18n.language} runPending={mutations.run.isPending} approvePending={mutations.approve.isPending} forwardPending={mutations.forward.isPending}
        reassignPending={mutations.reassign.isPending} removePending={mutations.remove.isPending} sendPending={mutations.send.isPending}
        run={(action, body) => mutations.run.mutate({ action, body })} onApprove={() => mutations.approve.mutate()} onForward={() => mutations.forward.mutate()}
        onReassign={() => mutations.reassign.mutate()} onRemove={() => mutations.remove.mutate()} onSend={() => mutations.send.mutate()}
      />
    </>
  );
}
