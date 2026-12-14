import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { DateText } from '../../shared/DateText';
import { Button, Card, Dialog, EmptyState, Select, Textarea, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import { iso } from '../../shared/bidi';
import './MovementsCard.css';

/**
 * The paper original moving from factory to factory: who sent it, who signed for it and when.
 * A movement nobody has signed for yet is still on its way; once it is signed for, the
 * "where is it now" card follows the paper.
 *
 * The paper leaves from the factory it is in, not the one that raised it, so the dialog asks the
 * server which factories this account may send it on to from there.
 */
export function MovementsCard({ documentId, lang }: { documentId: string; lang: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState('');
  const [note, setNote] = useState('');
  const list = useQuery({ queryKey: ['tracking-movements', documentId], queryFn: () => queries.trackingMovements(documentId) });
  const targets = useQuery({ queryKey: ['tracking-movement-targets', documentId], queryFn: () => queries.trackingMovementTargets(documentId) });
  const close = () => { setOpen(false); setTarget(''); setNote(''); };
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['tracking-movements', documentId] });
    await queryClient.invalidateQueries({ queryKey: ['tracking-movement-targets', documentId] });
    await queryClient.invalidateQueries({ queryKey: ['tracking-paper', documentId] });
  };
  const send = useMutation({
    mutationFn: () => queries.trackingSendMovement(documentId, { toSiteId: target, ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: async () => { close(); toast('success', t('tracking.movementSent')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const receive = useMutation({
    mutationFn: (movementId: string) => queries.trackingReceiveMovement(documentId, movementId),
    onSuccess: async () => { toast('success', t('tracking.movementReceived')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const items = list.data?.items ?? [];
  const places = targets.data?.items ?? [];
  const from = targets.data?.currentSiteCode ?? '';

  return (
    <Card>
      <div className="movements__head">
        <h3 className="card__title">{t('tracking.movements')}</h3>
        {places.length > 0 && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{t('tracking.sendPaper')}</Button>
        )}
      </div>
      {items.length === 0 ? (
        <EmptyState title={t('tracking.noMovements')} />
      ) : (
        <ol className="movements">
          {items.map((m) => (
            <li key={m.id} className="movements__item">
              <div className="movements__route">
                <bdi>{m.fromSiteCode ?? '—'}</bdi>
                <span aria-hidden="true" className="movements__arrow" />
                <bdi>{m.toSiteCode}</bdi>
              </div>
              <div className="movements__meta">
                <span><Trans i18nKey="tracking.sentBy" values={{ name: iso(m.sentByName) }} components={{ date: <DateText value={m.sentAt} withTime /> }} /></span>
                {m.receivedAt ? (
                  <span className="movements__delivered"><Trans i18nKey="tracking.receivedBy" values={{ name: iso(m.receivedByName ?? '') }} components={{ date: <DateText value={m.receivedAt} withTime /> }} /></span>
                ) : (
                  <span className="movements__transit">{t('tracking.inTransit')}</span>
                )}
                {m.note ? <span className="movements__note">{m.note}</span> : null}
              </div>
              {!m.receivedAt && (
                <Button size="sm" loading={receive.isPending} onClick={() => receive.mutate(m.id)}>{t('tracking.confirmReceipt')}</Button>
              )}
            </li>
          ))}
        </ol>
      )}
      {open && (
        <Dialog
          title={t('tracking.sendPaperTitle')}
          onClose={close}
          actions={
            <>
              <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
              <Button disabled={!target} loading={send.isPending} onClick={() => send.mutate()}>{t('tracking.sendPaper')}</Button>
            </>
          }
        >
          <p>{t('tracking.sendPaperBody')}</p>
          <p>{t('tracking.fromFactory', { code: from })}</p>
          <Select label={t('tracking.toFactory')} value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">{t('tracking.chooseFactory')}</option>
            {places.map((s) => <option key={s.id} value={s.id}>{s.code} · {lang === 'ar' ? s.nameAr : s.nameEn}</option>)}
          </Select>
          <Textarea label={t('tracking.movementNote')} hint={t('common.optional')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </Dialog>
      )}
    </Card>
  );
}
