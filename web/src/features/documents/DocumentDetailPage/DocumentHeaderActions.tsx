import { useTranslation, Trans } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, useToast } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import { type DocumentDetail, type DocumentStatusEntry } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { DateText } from '../../../shared/DateText';
import { iso } from '../../../shared/bidi';
import { StatusBadge } from '../StatusBadge';
import { documentStatusView } from '../documentStatusView';
import { type Dialogs } from './Dialogs';

type HeaderProps = {
  id: string; doc: DocumentDetail; can: (action: string) => boolean; runPending: boolean; archivePending: boolean;
  onRun: (action: string) => void; onDialog: (dialog: Dialogs) => void; onArchive: () => void; onOpenConnection: () => void;
};

export function DocumentHeaderActions({ id, doc, can, runPending, archivePending, onRun, onDialog, onArchive, onOpenConnection }: HeaderProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const apiError = useApiError();
  const download = (run: Promise<void>) => void run.catch((error) => toast('error', apiError(error)));
  return <PageHeader title={doc.number ?? t('common.draftNumber')}
    subtitle={`${t(`docTypes.${doc.typeCode}`, { defaultValue: doc.typeCode })} · ${t('detail.createdBy', { name: doc.creatorName })} · ${t('detail.revision', { revision: doc.revision })}`}
    actions={<div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
      {can('documents.create') && <Button variant="secondary" onClick={() => navigate(`/documents/new?from=${id}`)}>{t('actions.duplicate')}</Button>}
      {doc.actions.edit && <Button variant="secondary" onClick={() => navigate(`/documents/${id}/edit`)}>{t('actions.edit')}</Button>}
      {doc.actions.submit && <Button loading={runPending} onClick={() => onRun('submit')}>{t('actions.submit')}</Button>}
      {doc.actions.withdraw && <Button variant="danger" onClick={() => onDialog('withdraw')}>{t('actions.withdraw')}</Button>}
      {doc.actions.forward && <Button variant="secondary" onClick={() => onDialog('forward')}>{t('granular.forward')}</Button>}
      {doc.actions.reassign && <Button variant="secondary" onClick={() => onDialog('reassign')}>{t('granular.reassign')}</Button>}
      {doc.actions.delete && <Button variant="danger" onClick={() => onDialog('delete')}>{t('granular.deleteDraft')}</Button>}
      {doc.actions.cancel && <Button variant="danger" onClick={() => onDialog('cancel')}>{t('actions.cancel')}</Button>}
      {doc.actions.return && <Button variant="secondary" onClick={() => onDialog('return')}>{t('actions.return')}</Button>}
      {doc.actions.receive && <Button variant="secondary" loading={runPending} onClick={() => onRun('receive')}>{t('actions.receive')}</Button>}
      {doc.actions.approve && <Button onClick={() => onDialog('approve')}>{t('actions.approve')}</Button>}
      {doc.actions.relay && <Button onClick={() => onDialog('relay')}>{t('actions.relay')}</Button>}
      {doc.actions.purchase && <Button onClick={() => onDialog('purchase')}>{t('actions.purchase')}</Button>}
      {doc.actions.pay && <Button onClick={() => onDialog('pay')}>{t('actions.pay')}</Button>}
      {can('archiveManage') && documentStatusView(doc.status).finished && <Button variant="secondary" loading={archivePending} onClick={onArchive}>{t('archive.fileNow')}</Button>}
      {doc.connections.length > 0 && <Button variant="secondary" onClick={onOpenConnection}>{t('integrations.send')}</Button>}
      {can('etaInvoice') && <Button variant="secondary" onClick={() => navigate(`/documents/${id}/eta`)}>{t('eta.openOnPaper')}</Button>}
      {doc.actions.exportPdf !== false && <Button variant="secondary" onClick={() => download(queries.downloadDocumentPdf(id, i18n.language === 'ar' ? 'ar' : 'en', `${doc.number ?? id}.pdf`))}>{t('actions.exportPdf')}</Button>}
      {doc.actions.print === true && <Button variant="secondary" onClick={() => navigate(`/documents/${id}/print`)}>{t('print.button')}</Button>}
      <Button variant="secondary" onClick={() => download(queries.downloadDocumentPdfForm(id, 'full', `${doc.number ?? id}-full.pdf`))}>{t('pdfForm.printFull')}</Button>
      <Button variant="secondary" onClick={() => download(queries.downloadDocumentPdfForm(id, 'inputs', `${doc.number ?? id}-inputs.pdf`))}>{t('pdfForm.printInputs')}</Button>
    </div>} />;
}

export function DocumentStatusSummary({ doc, lang }: { doc: DocumentDetail; lang: string }) {
  const { t } = useTranslation();
  const statusView = documentStatusView(doc.status);
  const entry: DocumentStatusEntry | null = doc.currentStatus;
  const preferred = entry ? lang === 'ar' ? entry.nameAr ?? entry.nameEn : entry.nameEn ?? entry.nameAr : undefined;
  const label = !entry ? undefined : preferred || (entry.kind === 'stage' && entry.stepNo !== null ? t('docadmin.stage', { n: entry.stepNo }) : t(`status.${entry.code}`, { defaultValue: entry.code }));
  return <>
    <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
      <StatusBadge status={doc.status} label={label} />
      {doc.stepRole && <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{t('detail.inStage', { step: doc.currentStep, role: t(`roles.${doc.stepRole}`) })}</span>}
      {doc.stepRole && doc.where && doc.where.holders.length > 0 && <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{t('detail.withPeople', { names: doc.where.holders.map((holder) => holder.onBehalfOfName ? `${iso(holder.name)} (${t('detail.onBehalfOf', { name: iso(holder.onBehalfOfName) })})` : iso(holder.name)).join(t('detail.nameSep')) })}</span>}
      {statusView.returnedToAdmin && <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{t('detail.waitingRelay')}</span>}
      {doc.deadline && statusView.inReview && <span style={{ color: doc.deadline.overdue ? 'var(--color-danger)' : 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
        {doc.deadline.overdue ? t('detail.stageOverdue', { hours: Math.abs(doc.deadline.hoursLeft) }) : <Trans i18nKey="detail.stageDueAt" components={{ date: <DateText value={doc.deadline.dueAt} withTime /> }} />}
      </span>}
      {doc.onBehalfOfName && <Badge tone="warning">{t('detail.actingOnBehalf', { name: doc.onBehalfOfName })}</Badge>}
      {doc.isDemo && <Badge tone="warning">{t('detail.demoPaper')}</Badge>}
    </div>
    {doc.returnedComment && statusView.showReturnedBanner && <Card role="note" style={{ borderColor: 'var(--color-warning)' }}>
      <h3 className="card__title">{statusView.cancelled ? t('actions.cancelReason') : t('detail.returnedBanner')}</h3>
      <p style={{ whiteSpace: 'pre-wrap' }}>{doc.returnedComment}</p>
      {doc.deadline?.kind === 'resubmit' && <p style={{ color: doc.deadline.overdue ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
        {doc.deadline.overdue ? t('detail.returnOverdue', { hours: Math.abs(doc.deadline.hoursLeft) }) : <Trans i18nKey="detail.returnDueAt" components={{ date: <DateText value={doc.deadline.dueAt} withTime /> }} />}
      </p>}
    </Card>}
  </>;
}
