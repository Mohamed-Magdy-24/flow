import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import type { DocumentDetail } from '../../shared/api/types';
import { iso } from '../../shared/bidi';
import { appLocale, DEFAULT_CURRENCY, formatAmount } from '../../shared/format';
import { DateText } from '../../shared/DateText';

import { DotMatrix, NetworkGraph, StatCards, StepTimeline, type DotCell, type GraphNode, type TimelineStep } from '../../design-system/components';
import './FlowView.css';

/**
 * The paper moving through its own cycle, drawn from the document's real workflow: a dot field that
 * assembles into the path the paper has covered, the stages as a network, the run itself with a
 * live position, and the numbers behind it counting up. Every number and name here comes from the
 * document; nothing is mocked.
 */
export function FlowView({ doc, lang }: { doc: DocumentDetail; lang: string }) {
  const { t } = useTranslation();
  const stages = doc.workflowSteps;
  const total = stages.length;
  const decisions = useMemo(() => {
    const map = new Map<number, { decision: string | null; name: string | null; at: string | null; signed: boolean }>();
    for (const step of doc.steps) {
      if (!step.decision) continue;
      map.set(step.step_no, { decision: step.decision, name: step.assignee_name, at: step.decided_at, signed: step.signed === true });
    }
    return map;
  }, [doc.steps]);

  const lastStep = stages.reduce((max, s) => Math.max(max, s.stepNo), 0);
  const finished = doc.status === 'APPROVED' || doc.status === 'PAID';
  const at = finished ? lastStep + 1 : doc.status === 'IN_REVIEW' && doc.currentStep !== null ? doc.currentStep : 0;
  const createdAt = new Date(doc.createdAt);
  const arabic = lang === 'ar';
  const factoryName = (arabic ? doc.siteNameAr : doc.siteNameEn) || doc.siteCode;
  const departmentName = (arabic ? doc.departmentNameAr : doc.departmentNameEn) ?? null;
  const typedSection = typeof doc.payload.section === 'string' && doc.payload.section.trim() ? doc.payload.section.trim() : null;
  const sectionName = typedSection ?? departmentName ?? t('flow.noSection');
  const fields: [string, ReactNode][] = [
    // A month name and a year on their own carry no order to get wrong; the whole date is a run.
    [t('flow.month'), new Intl.DateTimeFormat(appLocale(lang), { month: 'long' }).format(createdAt)],
    [t('flow.year'), new Intl.DateTimeFormat(appLocale(lang), { year: 'numeric' }).format(createdAt)],
    [t('flow.date'), <DateText value={createdAt.toISOString()} />],
    [t('flow.type'), t(`docTypes.${doc.typeCode}`, { defaultValue: doc.typeCode })],
    [t('flow.number'), doc.number ?? t('common.draftNumber')],
    [t('flow.section'), sectionName],
  ];

  const roleName = (stage: { roleCode: string | null; assigneeName?: string | null }) => stage.assigneeName ?? (stage.roleCode ? t(`roles.${stage.roleCode}`, { defaultValue: stage.roleCode }) : '');
  const stageState = (index: number): 'done' | 'current' | 'todo' => {
    const decision = decisions.get(stages[index]!.stepNo);
    if (decision?.decision === 'approved') return 'done';
    const isCurrent = !finished && doc.status === 'IN_REVIEW' && doc.currentStep === stages[index]!.stepNo;
    return isCurrent ? 'current' : 'todo';
  };
  const states = stages.map((_, i) => stageState(i));
  const approved = states.filter((s) => s === 'done').length;
  const currentIndex = states.indexOf('current');
  const reachedIndex = currentIndex >= 0 ? currentIndex - 1 : finished ? total - 1 : approved - 1;

  // The dot field draws the path the paper has covered: a rising run of dots, lit up to the stage
  // the paper has reached, with the stage waiting now in the accent colour.
  const dots = useMemo(() => {
    const cells: DotCell[] = [];
    const cols = 40;
    const rows = 20;
    for (let x = 0; x < cols; x++) {
      const share = cols > 1 ? x / (cols - 1) : 1;
      const stageAt = total > 1 ? Math.round(share * (total - 1)) : 0;
      const top = rows - 1 - Math.round(share * (rows - 1));
      for (let y = top; y < rows; y++) {
        const tone = stageAt === currentIndex ? 'accent' : stageAt <= reachedIndex ? 'ink' : 'faint';
        cells.push({ x, y, tone });
      }
    }
    return cells;
  }, [total, reachedIndex, currentIndex]);
  const dotSignature = `${total}:${reachedIndex}:${currentIndex}:${doc.revision}`;

  const graphNodes: GraphNode[] = stages.map((stage, i) => ({
    id: String(stage.stepNo),
    label: t('flow.stage', { n: stage.stepNo }),
    state: states[i]!,
  }));
  const graphEdges = stages.slice(0, -1).map((stage, i) => ({
    from: String(stage.stepNo),
    to: String(stages[i + 1]!.stepNo),
    state: (states[i + 1] === 'current' ? 'current' : states[i] === 'done' ? 'done' : 'todo') as 'done' | 'current' | 'todo',
  }));

  const timelineSteps: TimelineStep[] = stages.map((stage, i) => {
    const decision = decisions.get(stage.stepNo);
    const who = decision?.name ? iso(decision.name) : '';
    const caption =
      decision?.decision === 'approved' && decision.at
        ? who
          ? <Trans i18nKey="flow.approvedBy" values={{ name: who }} components={{ date: <DateText value={decision.at} withTime /> }} />
          : <DateText value={decision.at} withTime />
        : decision?.decision === 'approved'
          ? (who ? t('flow.approvedByNoDate', { name: who }) : null)
          : decision?.decision === 'returned'
          ? t('flow.returned')
          : states[i] === 'current'
            ? t('flow.waiting')
            : t('flow.notReached');
    return {
      id: String(stage.stepNo),
      label: `${t('flow.stage', { n: stage.stepNo })} · ${roleName(stage)}`,
      percent: Math.round(((i + 1) / Math.max(1, total)) * 100),
      state: states[i]!,
      caption,
    };
  });

  const endOfCycle = doc.payment?.paidAt ? new Date(doc.payment.paidAt) : new Date();
  const daysInCycle = Math.max(0, Math.round((endOfCycle.getTime() - createdAt.getTime()) / 86_400_000));
  const amount = doc.amount === null ? null : Number(doc.amount);
  // The same formatter as every other amount: figure first, ISO code after it.
  const money = (value: number) => formatAmount(String(value), doc.currency ?? DEFAULT_CURRENCY, appLocale(lang));
  const stats = [
    {
      key: 'stages',
      label: t('flow.stagesApproved'),
      value: approved,
      // Kept left-to-right inside an Arabic sentence: a ratio reads the same way in both directions.
      format: (v: number) => `\u200E${Math.round(v)} / ${total}\u200E`,
      barPercent: total > 0 ? (approved / total) * 100 : 0,
      caption: t('flow.ofTotal', { done: approved, total }),
    },
    { key: 'days', label: t('flow.daysInCycle'), value: daysInCycle, format: (v: number) => String(Math.round(v)) },
    ...(amount !== null && Number.isFinite(amount) ? [{ key: 'amount', label: t('flow.amount'), value: amount, format: money }] : []),
    ...(doc.where
      ? [{ key: 'atStage', label: t('flow.daysAtStage'), value: Math.round((doc.where.hours / 24) * 10) / 10, format: (v: number) => String(Math.round(v * 10) / 10) }]
      : []),
  ];
  const approvers = doc.steps
    .filter((s) => s.decision === 'approved' && s.assignee_name)
    .map((s) => ({ name: iso(s.assignee_name as string), hint: t('flow.stage', { n: s.step_no }) }));

  return (
    <section className="flow" aria-label={t('flow.title')}>
      <header className="flow__head">
        <div className="flow__intro">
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
        <DotMatrix className="flow__dots" rows={20} cols={40} cells={dots} label={t('flow.dotsLabel')} signature={dotSignature} />
        <dl className="flow__fields">
          {fields.map(([label, value]) => (
            <div key={label} className="flow__field">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="flow__stats">
        <StatCards stats={stats} avatars={approvers} avatarLabel={t('flow.approvers')} />
      </div>

      <div className="flow__boards">
        <figure className="flow__board">
          <figcaption className="flow__board-title">{t('flow.graphLabel')}</figcaption>
          <NetworkGraph nodes={graphNodes} edges={graphEdges} label={t('flow.graphLabel')} rtl={arabic} />
        </figure>
        <figure className="flow__board">
          <figcaption className="flow__board-title">{t('flow.timelineLabel')}</figcaption>
          <StepTimeline
            steps={timelineSteps}
            label={t('flow.timelineLabel')}
            projectionLabel={t('flow.projected')}
          />
        </figure>
      </div>

      <div className="flow__rail-wrap">
      <ol className="flow__rail">
        {stages.map((stage, index) => {
          const decision = decisions.get(stage.stepNo);
          const done = decision?.decision === 'approved';
          const current = !finished && doc.status === 'IN_REVIEW' && doc.currentStep === stage.stepNo;
          const returned = decision?.decision === 'returned';
          const state = done ? 'done' : returned ? 'returned' : current ? 'current' : 'todo';
          return (
            <li key={stage.stepNo} className={`flow__stage flow__stage--${state}`} style={{ '--i': index } as CSSProperties}>
              <div className="flow__card">
                <span className="flow__stage-no">{t('flow.stage', { n: stage.stepNo })}</span>
                <strong className="flow__role">{roleName(stage)}</strong>
                {done && decision?.name ? (
                  <span className="flow__who">
                    {t('flow.approvedByNoDate', { name: iso(decision.name) })}
                    {decision.at ? <DateText className="flow__when" value={decision.at} withTime /> : null}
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
              {index < stages.length - 1 ? <span className="flow__arrow" aria-hidden="true" /> : null}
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
      </div>
    </section>
  );
}
