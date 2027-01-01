import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, SkeletonRows, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { QrCode } from '../account/TwoFactorCard/QrCode';
import { appLocale, formatAmount } from '../../shared/format';
import { DateText } from '../../shared/DateText';
import { printSheetView, type PrintSignature, type PrintStepView } from './printSheetView';
import { PrintOptions } from './PrintOptions';
import { usePrintOptions } from './usePrintOptions';
import './PrintSheetPage.css';

function PlacedSignatureMarks({ signatures }: { signatures: PrintSignature[] }) {
  const { t } = useTranslation();
  return <>{signatures.map((sig) => (
    <figure key={`${sig.stepNo}-${sig.revision}`} className="sheet__sign" style={{ display: 'inline-block', marginInlineStart: 'var(--space-3)' }}>
      <img src={sig.dataUrl} alt={sig.signerName ?? t('print.signature')} />
      <figcaption>{[sig.signerName, sig.signerPublicId].filter(Boolean).join(' · ')}</figcaption>
    </figure>
  ))}</>;
}


function PrintApprovalsTable({ steps, signatures }: { steps: PrintStepView[]; signatures: boolean }) {
  const { t } = useTranslation();
  return <>
    <h2 className="sheet__h2">{t('print.approvals')}</h2>
    <table className="sheet__table sheet__table--steps">
      <thead>
        <tr>
          <th scope="col">{t('print.stage')}</th>
          <th scope="col">{t('print.role')}</th>
          <th scope="col">{t('print.decidedBy')}</th>
          <th scope="col">{t('print.decision')}</th>
          <th scope="col">{t('print.at')}</th>
          {signatures && <th scope="col">{t('print.signature')}</th>}
        </tr>
      </thead>
      <tbody>
        {steps.map((step) => (
          <tr key={step.stepNo} className={step.skipped ? 'is-skipped' : undefined}>
            <td>{step.stepNo}</td>
            <td>{step.role}</td>
            <td>{step.decidedBy}</td>
            <td>{step.decision}</td>
            <td>{step.decidedAt ? <DateText value={step.decidedAt} withTime /> : '—'}</td>
            {signatures && <td className="sheet__sign">{step.signatureImage ? <img src={step.signatureImage} alt={t('print.signature')} /> : null}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  </>;
}

export function PrintSheetPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const ar = i18n.language === 'ar';
  const sheet = useQuery({ queryKey: ['print-sheet', id], queryFn: () => queries.printSheet(id) });
  // QR print (#53) and amount in words (#52): the same extras read the paper screen uses.
  const extras = useQuery({
    queryKey: ['paper-extras', id],
    queryFn: () => queries.paperExtras(id),
  });
  const record = useMutation({ mutationFn: (copy: 'soft' | 'hard') => queries.recordPrint(id, copy) });
  const { parts, toggle, paper, setPaper } = usePrintOptions();
  if (sheet.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (sheet.isError) {
    return (
      <EmptyState tone="error" title={t('print.notAllowed')} body={t('print.whoMayPrint')}
        action={<Link className="btn btn--ghost btn--sm" to="/settings/paper-permissions">{t('print.whereSet')}</Link>} />
    );
  }
  const view = printSheetView(sheet.data!, ar, t);
  const { detail, typeName, siteName, fields, placedAt } = view;
  const print = () => {
    record.mutate('hard');
    toast('success', t('print.hardDone'));
    window.print();
  };
  return (
    <div className="sheet-page" dir={ar ? 'rtl' : 'ltr'}>
      <div className="sheet-page__bar">
        <Link className="btn btn--ghost btn--sm" to={`/documents/${id}`}>{t('print.back')}</Link>
        <span className="sheet-page__note">{t('print.recorded')}</span>
        <button type="button" className="btn btn--sm" onClick={print}>{t('print.hard')}</button>
      </div>
      <PrintOptions parts={parts} toggle={toggle} paper={paper} setPaper={setPaper} />
      <style>{`@page { size: ${paper}; margin: 16mm; }`}</style>
      <article className="sheet">
        {parts.header && <header className="sheet__head">
          <div>
            <div className="sheet__brand">{t('app.name')}</div>
            <h1 className="sheet__title">{typeName}</h1>
            <div className="sheet__sub">{siteName} · {detail.siteCode}</div>
          </div>
          <div className="sheet__stamp">
            <div className="sheet__number">{detail.number ?? '—'}</div>
            <div className="sheet__status">{view.statusLabel}</div>
            {extras.data && <div className="sheet__qr"><QrCode modules={extras.data.qr.modules} label={t('print.qr')} /></div>}
          </div>
        </header>}
        {parts.signatures && placedAt('header').length > 0 && <div><PlacedSignatureMarks signatures={placedAt('header')} /></div>}
        {parts.details && <dl className="sheet__meta">
          <div><dt>{t('print.summary')}</dt><dd>{detail.summary}</dd></div>
          <div><dt>{t('print.createdBy')}</dt><dd>{detail.creatorName}</dd></div>
          <div><dt>{t('print.createdAt')}</dt><dd><DateText value={detail.createdAt} withTime /></dd></div>
          <div><dt>{t('print.amount')}</dt><dd>{detail.amount ? formatAmount(detail.amount, detail.currency, appLocale(i18n.language)) : '—'}</dd></div>
          {extras.data?.amountWords && (
            <div><dt>{t('print.amountWords')}</dt><dd>{ar ? extras.data.amountWords.ar : extras.data.amountWords.en}</dd></div>
          )}
        </dl>}
        {parts.fields && fields.length > 0 && (
          <table className="sheet__table">
            <tbody>
              {fields.map((f) => (
                <tr key={f.key}><th scope="row">{f.label}</th><td>{f.value}
                  {parts.signatures && <PlacedSignatureMarks signatures={placedAt(f.key)} />}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        {parts.approvals && <PrintApprovalsTable steps={view.steps} signatures={parts.signatures} />}
        {parts.signatures && placedAt('footer').length > 0 && <div><PlacedSignatureMarks signatures={placedAt('footer')} /></div>}
        {parts.footer && <footer className="sheet__foot">
          <span>{t('print.generated')}</span>
          <span>{detail.number ?? detail.id}</span>
        </footer>}
      </article>
    </div>
  );
}
