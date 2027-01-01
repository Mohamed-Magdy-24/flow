import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { Trans, useTranslation } from 'react-i18next';
import { DateText } from '../../shared/DateText';
import { Link } from 'react-router-dom';
import { Button, Card, Dialog, Input, useToast } from '../../design-system/components';
import { iso } from '../../shared/bidi';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { PersonSelect } from '../documents/PersonSelect';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
interface PaperCardView {
  open: boolean; xfer: string | null; holder: string; location: string;
  /** The sentences for the parts of the paper's own record the server refused. */
  saveError: { [field: string]: string } | null;
}
const INITIAL_PAPER_CARD: PaperCardView = { open: false, xfer: null, holder: '', location: '', saveError: null };
export function PaperCard({ documentId }: { documentId: string }) { const { t } = useTranslation(); const { can } = useAuth(); const toast = useToast(); const apiError = useApiError(); const fieldErrors = useFieldErrors(); const queryClient = useQueryClient(); const { state, setter } = useViewModelState(INITIAL_PAPER_CARD); const { open, xfer, holder, location, saveError } = state; const setSaveError = setter('saveError'); const setOpen = setter('open'); const setXfer = setter('xfer'); const setHolder = setter('holder'); const setLocation = setter('location'); const query = useQuery({ queryKey: ['tracking-paper', documentId], queryFn: () => queries.trackingPaper(documentId) }); const paper = query.data; const close = useCallback(() => setOpen(false), [setOpen]); const save = useMutation({ mutationFn: () => queries.trackingSetPaper(documentId, { holder: holder.trim() || null, location: location.trim() || null }), onSuccess: async () => { setOpen(false); toast('success', t('tracking.paperSaved')); await queryClient.invalidateQueries({ queryKey: ['tracking-paper', documentId] }); }, onError: (e) => toast('error', apiError(e)), });
  const transfer = useMutation({
    mutationFn: () => queries.trackingTransfer(documentId, xfer),
    onSuccess: async () => { setXfer(null); toast('success', t('granular.transferred')); await queryClient.invalidateQueries({ queryKey: ['tracking-paper', documentId] }); await queryClient.invalidateQueries({ queryKey: ['tracking-trail', documentId] }); },
    onError: (e) => {
      // The refused value keeps its own sentence; the banner says nothing was recorded.
      setSaveError(fieldErrors(e));
      toast('error', apiError(e));
    },
  });
  const remind = useMutation({
    mutationFn: () => queries.trackingRemind(documentId),
    onSuccess: (r) => toast('success', t('granular.reminded', { count: r.sent })),
    onError: (e) => toast('error', apiError(e)),
  });
  if (!paper) {
    if (query.isLoading || !can('tracking.transfer')) return null;
    return (
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-3)' }}>
          <h3 className="card__title" style={{ margin: 0 }}>{t('tracking.paperTitle')}</h3>
          <Button variant="secondary" size="sm" onClick={() => setXfer('')}>{t('granular.transfer')}</Button>
        </div>
        {xfer !== null && (
          <Dialog title={t('granular.transferTitle')} onClose={() => setXfer(null)} actions={<><Button variant="ghost" onClick={() => setXfer(null)}>{t('common.cancel')}</Button><Button disabled={!xfer} loading={transfer.isPending} onClick={() => transfer.mutate()}>{t('granular.transfer')}</Button></>}>
            <p>{t('granular.transferBody')}</p>
            <PersonSelect label={t('granular.person')} value={xfer} onChange={setXfer} />
          </Dialog>
        )}
      </Card>
    );
  }
  const recorded = !!(paper.holder || paper.location);
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-3)' }}>
        <h3 className="card__title" style={{ margin: 0 }}>{t('tracking.paperTitle')}</h3>
        <span style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
        {can('tracking.transfer') && <Button variant="secondary" size="sm" onClick={() => setXfer('')}>{t('granular.transfer')}</Button>}
        {can('tracking.reminders') && <Button variant="secondary" size="sm" loading={remind.isPending} onClick={() => remind.mutate()}>{t('granular.remind')}</Button>}
        {can('trackingPaper') && (
          <Button variant="secondary" size="sm" onClick={() => { setHolder(paper.holder ?? ''); setLocation(paper.location ?? ''); setOpen(true); }}>
            {recorded ? t('tracking.paperEdit') : t('tracking.paperRecord')}
          </Button>
        )}
        </span>
      </div>
      {recorded ? (
        <div style={{ display: 'grid', gap: 'var(--space-1)', marginBlockStart: 'var(--space-2)' }}>
          {paper.holder && <span>{t('tracking.paperHolder')}: <strong>{iso(paper.holder)}</strong></span>}
          {paper.currentSiteCode && <span>{t('tracking.paperFactory')}: <strong>{iso(paper.currentSiteCode)}</strong></span>}
          {paper.location && <span>{t('tracking.paperLocation')}: <strong>{iso(paper.location)}</strong></span>}
          <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
            {t('canvas.whoPrints')} · <Link to="/settings/paper-permissions">{t('canvas.whoPrintsHint')}</Link>
          </span>
          {paper.updatedAt && <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}><Trans i18nKey="tracking.paperUpdated" values={{ name: iso(paper.updatedByName ?? '') }} components={{ date: <DateText value={paper.updatedAt} withTime /> }} /></span>}
        </div>
      ) : (
        <p style={{ margin: 'var(--space-2) 0 0', color: 'var(--color-text-muted)' }}>{t('tracking.paperNone')}</p>
      )}
      {xfer !== null && (
        <Dialog title={t('granular.transferTitle')} onClose={() => setXfer(null)} actions={<><Button variant="ghost" onClick={() => setXfer(null)}>{t('common.cancel')}</Button><Button disabled={!xfer} loading={transfer.isPending} onClick={() => transfer.mutate()}>{t('granular.transfer')}</Button></>}>
          <p>{t('granular.transferBody')}</p>
          <PersonSelect label={t('granular.person')} value={xfer} onChange={setXfer} />
        </Dialog>
      )}
      {open && (
        <Dialog
          title={t('tracking.paperTitle')}
          onClose={close}
          actions={
            <>
              <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
              <Button disabled={!holder.trim() && !location.trim()} loading={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
            </>
          }
        >
          <Input label={t('tracking.paperHolder')} value={holder} error={saveError?.holder} onChange={(e) => { setHolder(e.target.value); setSaveError(null); }} maxLength={120} optional />
          <Input label={t('tracking.paperLocation')} value={location} error={saveError?.location} onChange={(e) => { setLocation(e.target.value); setSaveError(null); }} maxLength={120} optional />
        </Dialog>
      )}
    </Card>
  );
}
