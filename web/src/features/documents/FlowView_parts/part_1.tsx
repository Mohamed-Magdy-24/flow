import type { CSSProperties, ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { DotMatrix, NetworkGraph, StatCards, StepTimeline, type DotCell, type GraphNode, type TimelineStep } from '../../../design-system/components';
import type { DocumentDetail } from '../../../shared/api/types';
import { iso } from '../../../shared/bidi';
import { DateText } from '../../../shared/DateText';
import type { FlowData, FlowDecision, FlowStageState } from './part_2';

export function FlowHeader({ doc, lang, fields, dots, dotSignature, factoryName }: {
  doc: DocumentDetail; lang: string; fields: [string, ReactNode][]; dots: DotCell[]; dotSignature: string; factoryName: string;
}) {
  const { t } = useTranslation();
  return <header className="flow__head">
    <div className="flow__intro"><p className="flow__eyebrow">{t('flow.eyebrow')}</p><h2 className="flow__number">{doc.number ?? t('common.draftNumber')}</h2>
      <p className="flow__sub"><span className="flow__factory">{factoryName.toUpperCase()}</span><span>·</span><span>{t(`docTypes.${doc.typeCode}`, { defaultValue: doc.typeCode })}</span><span>·</span><span>{doc.creatorName ? iso(doc.creatorName) : ''}</span></p>
    </div>
    <DotMatrix className="flow__dots" rows={20} cols={40} cells={dots} label={t('flow.dotsLabel')} signature={dotSignature} />
    <dl className="flow__fields">{fields.map(([label, value]) => <div key={label} className="flow__field"><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </header>;
}

export function FlowStats({ stats, approvers }: { stats: FlowData['stats']; approvers: FlowData['approvers'] }) {
  const { t } = useTranslation();
  return <div className="flow__stats"><StatCards stats={stats} avatars={approvers} avatarLabel={t('flow.approvers')} /></div>;
}

export function FlowBoards({ nodes, edges, timelineSteps, rtl }: {
  nodes: GraphNode[]; edges: { from: string; to: string; state: 'done' | 'current' | 'todo' }[]; timelineSteps: TimelineStep[]; rtl: boolean;
}) {
  const { t } = useTranslation();
  return <div className="flow__boards">
    <figure className="flow__board"><figcaption className="flow__board-title">{t('flow.graphLabel')}</figcaption><NetworkGraph nodes={nodes} edges={edges} label={t('flow.graphLabel')} rtl={rtl} /></figure>
    <figure className="flow__board"><figcaption className="flow__board-title">{t('flow.timelineLabel')}</figcaption><StepTimeline steps={timelineSteps} label={t('flow.timelineLabel')} projectionLabel={t('flow.projected')} /></figure>
  </div>;
}

export function FlowRail({ doc, data }: { doc: DocumentDetail; data: FlowData }) {
  const { t } = useTranslation();
  const roleName = (stage: { roleCode: string | null; assigneeName?: string | null }) => stage.assigneeName ?? (stage.roleCode ? t(`roles.${stage.roleCode}`, { defaultValue: stage.roleCode }) : '');
  return <div className="flow__rail-wrap"><ol className="flow__rail">
    {data.stages.map((stage, index) => {
      const decision = data.decisions.get(stage.stepNo);
      const done = decision?.decision === 'approved';
      const current = !data.finished && doc.status === 'IN_REVIEW' && doc.currentStep === stage.stepNo;
      const returned = decision?.decision === 'returned';
      const state = done ? 'done' : returned ? 'returned' : current ? 'current' : 'todo';
      return <li key={stage.stepNo} className={`flow__stage flow__stage--${state}`} style={{ '--i': index } as CSSProperties}>
        <div className="flow__card"><span className="flow__stage-no">{t('flow.stage', { n: stage.stepNo })}</span><strong className="flow__role">{roleName(stage)}</strong>
          {done && decision?.name ? <span className="flow__who">{t('flow.approvedByNoDate', { name: iso(decision.name) })}{decision.at && <DateText className="flow__when" value={decision.at} withTime />}</span>
            : returned ? <span className="flow__who flow__who--returned">{t('flow.returned')}</span>
              : current ? <span className="flow__who flow__who--current">{t('flow.waiting')}</span> : <span className="flow__who">{t('flow.notReached')}</span>}
          <span className="flow__marks">{stage.requiresSignature && <em className="flow__mark">{t('flow.needsSignature')}</em>}{stage.returnTo === 'accounts_admin' && <em className="flow__mark">{t('flow.viaAccounts')}</em>}{done && <Check size={14} className="flow__check" aria-hidden="true" />}</span>
        </div>
        {index < data.stages.length - 1 && <span className="flow__arrow" aria-hidden="true" />}
        {data.at === stage.stepNo && <span className="flow__paper" aria-hidden="true">{doc.number ?? t('flow.paper')}</span>}
      </li>;
    })}
    {data.finished && <li className="flow__stage flow__stage--done"><div className="flow__card"><span className="flow__stage-no">{t('flow.done')}</span><strong className="flow__role">{t(`status.${doc.status}`)}</strong></div>
      {data.at === data.lastStep + 1 && <span className="flow__paper flow__paper--done" aria-hidden="true">{doc.number ?? t('flow.paper')}</span>}
    </li>}
  </ol></div>;
}
