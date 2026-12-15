import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, SkeletonRows, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { appLocale, formatAmount } from '../../shared/format';
import './PrintSheetPage.css';
import { DateText } from '../../shared/DateText';

/**
 * The clean printable page of one paper: everything the paper says, the approvals in order and
 * the signature given at each one. Opening the page records nothing; the record is written when
 * someone actually prints, so a look is not logged as a copy taken out of the system.
 */
export function PrintSheetPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const ar = i18n.language === 'ar';
  const sheet = useQuery({ queryKey: ['print-sheet', id], queryFn: () => queries.printSheet(id) });
  const record = useMutation({ mutationFn: (copy: 'soft' | 'hard') => queries.recordPrint(id, copy) });

  if (sheet.isLoading) return <SkeletonRows label={t('common.loading')} />;
  // A refused print says why, in place, and points at the screen that decides it: pressing Print must
  // never look like a dead button or drop the person back on the home page.
  if (sheet.isError) {
    return (
      <EmptyState
        tone="error"
        title={t('print.notAllowed')}
        body={t('print.whoMayPrint')}
        action={
          <Link className="btn btn--ghost btn--sm" to="/settings/paper-permissions">
            {t('print.whereSet')}
          </Link>
        }
      />
    );
  }

  const { detail, typeNameEn, typeNameAr, fields: definitions, signatures, signaturePlacements = [] } = sheet.data!;
  const typeName = ar ? typeNameAr : typeNameEn;
  const siteName = ar ? detail.siteNameAr : detail.siteNameEn;
  const roleOf = (stepNo: number) => { const w = detail.workflowSteps.find((x) => x.stepNo === stepNo); return w?.assigneeName ?? w?.roleCode ?? ''; };
  const decidedAt = (stepNo: number) => [...detail.steps].filter((s) => s.step_no === stepNo).sort((a, b) => b.revision - a.revision)[0];
  // A printed voucher must not promise approvals that will never happen. Only the stages the paper
  // actually entered are printed; a stage a branch routed around is printed as skipped, and a stage
  // the paper never reached is left out entirely.
  const entered = new Set(detail.steps.map((s) => s.step_no));
  if (detail.currentStep !== null) entered.add(detail.currentStep);
  const lastEntered = entered.size ? Math.max(...entered) : 0;
  const printedSteps = detail.workflowSteps.filter((w) => entered.has(w.stepNo) || (w.stepNo < lastEntered && w.stepNo > 0));
  const anchorOf = (sig: (typeof signatures)[number]): string =>
    signaturePlacements.find((pl) => pl.subjectKind === 'person' && pl.userId === sig.signerUserId)?.anchor ??
    signaturePlacements.find((pl) => pl.subjectKind === 'role' && pl.roleCode === sig.signerRoleCode)?.anchor ??
    'approvals';
  const placedAt = (anchor: string) => signatures.filter((sig) => anchorOf(sig) === anchor);
  const signatureOf = (stepNo: number) => {
    const sig = signatures.find((s) => s.stepNo === stepNo);
    return sig && anchorOf(sig) === 'approvals' ? sig.dataUrl : null;
  };
  const placedMarks = (anchor: string) => placedAt(anchor).map((sig) => (
    <figure key={`${sig.stepNo}-${sig.revision}`} className="sheet__sign" style={{ display: 'inline-block', marginInlineStart: 'var(--space-3)' }}>
      <img src={sig.dataUrl} alt={sig.signerName ?? t('print.signature')} />
      <figcaption>{[sig.signerName, sig.signerPublicId].filter(Boolean).join(' · ')}</figcaption>
    </figure>
  ));
  // The label comes from the type's own field definition in the reader's language, so a sheet never
  // prints a stored key.
  const fields = Object.entries(detail.payload).map(([key, value]) => {
    const definition = definitions.find((f) => f.key === key);
    const label = definition
      ? (ar ? definition.labelAr ?? definition.labelEn : definition.labelEn ?? definition.labelAr) ??
        t(definition.labelKey, { defaultValue: definition.key })
      : t(`forms.${detail.typeCode.toLowerCase()}.${key}`, { defaultValue: key });
    return { key, label, value: typeof value === 'string' ? t(`forms.options.${value}`, { defaultValue: value }) : String(value ?? '') };
  });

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
      <article className="sheet">
        <header className="sheet__head">
          <div>
            <div className="sheet__brand">{t('app.name')}</div>
            <h1 className="sheet__title">{typeName}</h1>
            <div className="sheet__sub">{siteName} · {detail.siteCode}</div>
          </div>
          <div className="sheet__stamp">
            <div className="sheet__number">{detail.number ?? '—'}</div>
            <div className="sheet__status">{(ar ? detail.currentStatus?.nameAr : detail.currentStatus?.nameEn) ?? t(`status.${detail.status}`, { defaultValue: detail.status })}</div>
          </div>
        </header>
        {placedAt('header').length > 0 && <div>{placedMarks('header')}</div>}

        <dl className="sheet__meta">
          <div><dt>{t('print.summary')}</dt><dd>{detail.summary}</dd></div>
          <div><dt>{t('print.createdBy')}</dt><dd>{detail.creatorName}</dd></div>
          <div><dt>{t('print.createdAt')}</dt><dd><DateText value={detail.createdAt} withTime /></dd></div>
          <div><dt>{t('print.amount')}</dt><dd>{detail.amount ? formatAmount(detail.amount, detail.currency, appLocale(i18n.language)) : '—'}</dd></div>
        </dl>

        {fields.length > 0 && (
          <table className="sheet__table">
            <tbody>
              {fields.map((f) => (
                <tr key={f.key}><th scope="row">{f.label}</th><td>{f.value}{placedMarks(f.key)}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        <h2 className="sheet__h2">{t('print.approvals')}</h2>
        <table className="sheet__table sheet__table--steps">
          <thead>
            <tr>
              <th scope="col">{t('print.stage')}</th>
              <th scope="col">{t('print.role')}</th>
              <th scope="col">{t('print.decidedBy')}</th>
              <th scope="col">{t('print.decision')}</th>
              <th scope="col">{t('print.at')}</th>
              <th scope="col">{t('print.signature')}</th>
            </tr>
          </thead>
          <tbody>
            {printedSteps.map((w) => {
              const done = decidedAt(w.stepNo);
              const image = signatureOf(w.stepNo);
              const skipped = !entered.has(w.stepNo);
              return (
                <tr key={w.stepNo} className={skipped ? 'is-skipped' : undefined}>
                  <td>{w.stepNo}</td>
                  <td>{t(`roles.${roleOf(w.stepNo)}`, { defaultValue: roleOf(w.stepNo) })}</td>
                  <td>{skipped ? '—' : (done?.assignee_name ?? '—')}</td>
                  <td>{skipped ? t('print.skipped') : done?.decision ? t(`print.decisionKind.${done.decision}`, { defaultValue: done.decision }) : t('print.pending')}</td>
                  <td>{done?.decided_at ? <DateText value={done.decided_at} withTime /> : '—'}</td>
                  <td className="sheet__sign">{image ? <img src={image} alt={t('print.signature')} /> : null}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {placedAt('footer').length > 0 && <div>{placedMarks('footer')}</div>}
        <footer className="sheet__foot">
          <span>{t('print.generated')}</span>
          <span>{detail.number ?? detail.id}</span>
        </footer>
      </article>
    </div>
  );
}
