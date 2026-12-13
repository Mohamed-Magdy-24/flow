import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import type { DocumentDetail } from '../../shared/api/types';
import { iso } from '../../shared/bidi';
import { formatDateTime } from '../../shared/format';
import './FlowView.css';

/**
 * The paper moving through its own cycle, drawn from the document's real workflow: one card per
 * stage, the paper sitting at the stage it is at now, an arrow to the next stage, and a dot field
 * behind it that assembles into an arrow as the view appears. Every number and name here comes from
 * the document; nothing is mocked.
 */
export function FlowView({ doc, lang }: { doc: DocumentDetail; lang: string }) {
  const { t } = useTranslation();
  const decisions = useMemo(() => {
    const map = new Map<number, { decision: string | null; name: string | null; at: string | null; signed: boolean }>();
    for (const step of doc.steps) {
      if (!step.decision) continue;
      map.set(step.step_no, { decision: step.decision, name: step.assignee_name, at: step.decided_at, signed: step.signed === true });
    }
    return map;
  }, [doc.steps]);

  const lastStep = doc.workflowSteps.reduce((max, s) => Math.max(max, s.stepNo), 0);
  const finished = doc.status === 'APPROVED' || doc.status === 'PAID';
  const at = finished ? lastStep + 1 : doc.status === 'IN_REVIEW' && doc.currentStep !== null ? doc.currentStep : 0;
  const createdAt = new Date(doc.createdAt);
  const arabic = lang === 'ar';
  const factoryName = (arabic ? doc.siteNameAr : doc.siteNameEn) || doc.siteCode;
  const departmentName = (arabic ? doc.departmentNameAr : doc.departmentNameEn) ?? null;
  const typedSection = typeof doc.payload.section === 'string' && doc.payload.section.trim() ? doc.payload.section.trim() : null;
  const sectionName = typedSection ?? departmentName ?? t('flow.noSection');
  const fields: [string, string][] = [
    [t('flow.month'), new Intl.DateTimeFormat(lang, { month: 'long' }).format(createdAt)],
    [t('flow.year'), new Intl.DateTimeFormat(lang, { year: 'numeric' }).format(createdAt)],
    [t('flow.date'), new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(createdAt)],
    [t('flow.type'), t(`docTypes.${doc.typeCode}`, { defaultValue: doc.typeCode })],
    [t('flow.number'), doc.number ?? t('common.draftNumber')],
    [t('flow.section'), sectionName],
  ];
  const dots = useMemo(() => {
    // A sail: a tall left edge sloping down to the right, the shape the reference assembles from dots.
    const cols = 22;
    const rows = 15;
    const points: { x: number; y: number; brick: boolean }[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (col > (1 - row / rows) * cols) continue;
        points.push({ x: 6 + col * 9, y: 6 + row * 9, brick: (row * cols + col) % 9 === 0 });
      }
    }
    return points;
  }, []);

  return (
    <section className="flow" aria-label={t('flow.title')}>
      <svg className="flow__dots" viewBox="0 0 210 145" role="presentation" aria-hidden="true">
        {dots.map((dot, i) => (
          <circle
            key={`${dot.x}-${dot.y}`}
            cx={dot.x}
            cy={dot.y}
            r={2.1}
            className={dot.brick ? 'flow__dot flow__dot--brick' : 'flow__dot'}
            style={{ animationDelay: `${i * 5}ms` }}
          />
        ))}
      </svg>
      <header className="flow__head">
        <div>
          <p className="flow__eyebrow">{t('flow.eyebrow')}</p>
          <h2 className="flow__number">{doc.number ?? t('common.draftNumber')}</h2>
          <p className="flow__sub">
            <span className="flow__factory">{factoryName.toUpperCase()}</span>
            <span>·</span>
            <span>{t(`docTypes.${doc.typeCode}`, { defaultValue: doc.typeCode })}</span>
            <span>·</span>
            <span>{doc.creatorName ? iso(doc.creatorName) : ''}</span>
          </p>
        </div>
        <dl className="flow__fields">
          {fields.map(([label, value]) => (
            <div key={label} className="flow__field">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <ol className="flow__rail">
        {doc.workflowSteps.map((stage, index) => {
          const decision = decisions.get(stage.stepNo);
          const done = decision?.decision === 'approved';
          const current = !finished && doc.status === 'IN_REVIEW' && doc.currentStep === stage.stepNo;
          const returned = decision?.decision === 'returned';
          const state = done ? 'done' : returned ? 'returned' : current ? 'current' : 'todo';
          return (
            <li key={stage.stepNo} className={`flow__stage flow__stage--${state}`}>
              <div className="flow__card">
                <span className="flow__stage-no">{t('flow.stage', { n: stage.stepNo })}</span>
                <strong className="flow__role">{t(`roles.${stage.roleCode}`, { defaultValue: stage.roleCode })}</strong>
                {done && decision?.name ? (
                  <span className="flow__who">
                    {t('flow.approvedBy', { name: iso(decision.name) })}
                    {decision.at ? <bdi className="flow__when">{formatDateTime(decision.at, lang)}</bdi> : null}
                  </span>
                ) : returned ? (
                  <span className="flow__who flow__who--returned">{t('flow.returned')}</span>
                ) : current ? (
                  <span className="flow__who flow__who--current">{t('flow.waiting')}</span>
                ) : (
                  <span className="flow__who">{t('flow.notReached')}</span>
                )}
                <span className="flow__marks">
                  {stage.requiresSignature ? <em className="flow__mark">{t('flow.needsSignature')}</em> : null}
                  {stage.returnTo === 'accounts_admin' ? <em className="flow__mark">{t('flow.viaAccounts')}</em> : null}
                  {done ? <Check size={14} className="flow__check" aria-hidden="true" /> : null}
                </span>
              </div>
              {index < doc.workflowSteps.length - 1 ? <span className="flow__arrow" aria-hidden="true" /> : null}
              {at === stage.stepNo ? (
                <span className="flow__paper" aria-hidden="true">
                  {doc.number ?? t('flow.paper')}
                </span>
              ) : null}
            </li>
          );
        })}
        {finished ? (
          <li className="flow__stage flow__stage--done">
            <div className="flow__card">
              <span className="flow__stage-no">{t('flow.done')}</span>
              <strong className="flow__role">{t(`status.${doc.status}`)}</strong>
            </div>
            {at === lastStep + 1 ? <span className="flow__paper flow__paper--done" aria-hidden="true">{doc.number ?? t('flow.paper')}</span> : null}
          </li>
        ) : null}
      </ol>
    </section>
  );
}
