import { useMemo, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { DotCell, GraphNode, StatAvatar, StatItem, TimelineStep } from '../../../design-system/components';
import type { DocumentDetail } from '../../../shared/api/types';
import { iso } from '../../../shared/bidi';
import { appLocale, DEFAULT_CURRENCY, formatAmount } from '../../../shared/format';
import { DateText } from '../../../shared/DateText';
import { documentStatusView } from '../documentStatusView';
export type FlowStageState = 'done' | 'current' | 'todo';
export type FlowDecision = { decision: string | null; name: string | null; at: string | null; signed: boolean };
export type FlowData = {
  stages: DocumentDetail['workflowSteps']; decisions: Map<number, FlowDecision>; states: FlowStageState[];
  finished: boolean; at: number; lastStep: number; fields: [string, ReactNode][]; dots: DotCell[]; dotSignature: string;
  factoryName: string; stats: StatItem[]; approvers: StatAvatar[]; nodes: GraphNode[];
  edges: { from: string; to: string; state: 'done' | 'current' | 'todo' }[]; timelineSteps: TimelineStep[];
};

function useStageData(doc: DocumentDetail) {
  const { t } = useTranslation();
  const stages = doc.workflowSteps;
  const decisions = useMemo(() => {
    const map = new Map<number, FlowDecision>();
    for (const step of doc.steps) if (step.decision) map.set(step.step_no, { decision: step.decision, name: step.assignee_name, at: step.decided_at, signed: step.signed === true });
    return map;
  }, [doc.steps]);
  const lastStep = stages.reduce((max, stage) => Math.max(max, stage.stepNo), 0);
  const statusView = documentStatusView(doc.status, doc.currentStep);
  const finished = statusView.finished;
  const at = finished ? lastStep + 1 : statusView.currentStage ?? 0;
  const states = stages.map((stage): FlowStageState => {
    const decision = decisions.get(stage.stepNo);
    if (decision?.decision === 'approved') return 'done';
    return !finished && statusView.currentStage === stage.stepNo ? 'current' : 'todo';
  });
  const approved = states.filter((state) => state === 'done').length;
  const currentIndex = states.indexOf('current');
  const reachedIndex = currentIndex >= 0 ? currentIndex - 1 : finished ? stages.length - 1 : approved - 1;
  const roleName = (stage: { roleCode: string | null; assigneeName?: string | null }) => stage.assigneeName ?? (stage.roleCode ? t(`roles.${stage.roleCode}`, { defaultValue: stage.roleCode }) : '');
  return { stages, decisions, states, lastStep, finished, at, approved, currentIndex, reachedIndex, roleName };
}

function useHeaderAndStatData(doc: DocumentDetail, lang: string, stage: ReturnType<typeof useStageData>) {
  const { t } = useTranslation();
  const createdAt = new Date(doc.createdAt);
  const factoryName = ((lang === 'ar' ? doc.siteNameAr : doc.siteNameEn) || doc.siteCode);
  const departmentName = (lang === 'ar' ? doc.departmentNameAr : doc.departmentNameEn) ?? null;
  const typedSection = typeof doc.payload.section === 'string' && doc.payload.section.trim() ? doc.payload.section.trim() : null;
  const fields: [string, ReactNode][] = [
    [t('flow.month'), new Intl.DateTimeFormat(appLocale(lang), { month: 'long' }).format(createdAt)],
    [t('flow.year'), new Intl.DateTimeFormat(appLocale(lang), { year: 'numeric' }).format(createdAt)],
    [t('flow.date'), <DateText value={createdAt.toISOString()} />],
    [t('flow.type'), t(`docTypes.${doc.typeCode}`, { defaultValue: doc.typeCode })],
    [t('flow.number'), doc.number ?? t('common.draftNumber')],
    [t('flow.section'), typedSection ?? departmentName ?? t('flow.noSection')],
  ];
  const daysInCycle = Math.max(0, Math.round(((doc.payment?.paidAt ? new Date(doc.payment.paidAt) : new Date()).getTime() - createdAt.getTime()) / 86_400_000));
  const amount = doc.amount === null ? null : Number(doc.amount);
  const money = (value: number) => formatAmount(String(value), doc.currency ?? DEFAULT_CURRENCY, appLocale(lang));
  const stats: StatItem[] = [
    { key: 'stages', label: t('flow.stagesApproved'), value: stage.approved, format: (value) => `\u200E${Math.round(value)} / ${stage.stages.length}\u200E`, barPercent: stage.stages.length > 0 ? (stage.approved / stage.stages.length) * 100 : 0, caption: t('flow.ofTotal', { done: stage.approved, total: stage.stages.length }) },
    { key: 'days', label: t('flow.daysInCycle'), value: daysInCycle, format: (value) => String(Math.round(value)) },
    ...(amount !== null && Number.isFinite(amount) ? [{ key: 'amount', label: t('flow.amount'), value: amount, format: money }] : []),
    ...(doc.where ? [{ key: 'atStage', label: t('flow.daysAtStage'), value: Math.round((doc.where.hours / 24) * 10) / 10, format: (value: number) => String(Math.round(value * 10) / 10) }] : []),
  ];
  const approvers = doc.steps.filter((step) => step.decision === 'approved' && step.assignee_name).map((step) => ({ name: iso(step.assignee_name as string), hint: t('flow.stage', { n: step.step_no }) }));
  return { createdAt, factoryName, fields, stats, approvers };
}

function useChartData(doc: DocumentDetail, lang: string, stage: ReturnType<typeof useStageData>): Pick<FlowData, 'dots' | 'dotSignature' | 'nodes' | 'edges' | 'timelineSteps'> {
  const { t } = useTranslation();
  const dots = useMemo(() => {
    const cells: DotCell[] = [];
    for (let x = 0; x < 40; x++) {
      const share = x / 39;
      const stageAt = stage.stages.length > 1 ? Math.round(share * (stage.stages.length - 1)) : 0;
      const top = 19 - Math.round(share * 19);
      for (let y = top; y < 20; y++) cells.push({ x, y, tone: stageAt === stage.currentIndex ? 'accent' : stageAt <= stage.reachedIndex ? 'ink' : 'faint' });
    }
    return cells;
  }, [stage.stages.length, stage.reachedIndex, stage.currentIndex]);
  const nodes = stage.stages.map((item, index) => ({ id: String(item.stepNo), label: t('flow.stage', { n: item.stepNo }), state: stage.states[index]! }));
  const edges = stage.stages.slice(0, -1).map((item, index) => ({
    from: String(item.stepNo), to: String(stage.stages[index + 1]!.stepNo),
    state: (stage.states[index + 1] === 'current' ? 'current' : stage.states[index] === 'done' ? 'done' : 'todo') as 'done' | 'current' | 'todo',
  }));
  const timelineSteps: TimelineStep[] = stage.stages.map((item, index) => {
    const decision = stage.decisions.get(item.stepNo);
    const who = decision?.name ? iso(decision.name) : '';
    const caption = decision?.decision === 'approved' && decision.at
      ? who ? <Trans i18nKey="flow.approvedBy" values={{ name: who }} components={{ date: <DateText value={decision.at} withTime /> }} /> : <DateText value={decision.at} withTime />
      : decision?.decision === 'approved' ? (who ? t('flow.approvedByNoDate', { name: who }) : null)
        : decision?.decision === 'returned' ? t('flow.returned') : stage.states[index] === 'current' ? t('flow.waiting') : t('flow.notReached');
    return { id: String(item.stepNo), label: `${t('flow.stage', { n: item.stepNo })} · ${stage.roleName(item)}`, percent: Math.round(((index + 1) / Math.max(1, stage.stages.length)) * 100), state: stage.states[index]!, caption };
  });
  return { dots, dotSignature: `${stage.stages.length}:${stage.reachedIndex}:${stage.currentIndex}:${doc.revision}`, nodes, edges, timelineSteps };
}

export function useFlowViewData(doc: DocumentDetail, lang: string): FlowData {
  const stage = useStageData(doc);
  const summary = useHeaderAndStatData(doc, lang, stage);
  const charts = useChartData(doc, lang, stage);
  return { ...stage, ...summary, ...charts };
}
