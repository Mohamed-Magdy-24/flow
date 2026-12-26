import { useTranslation } from 'react-i18next';
import type { CycleGraphNode, DocumentDetail } from '../../../shared/api/types';
import { iso } from '../../../shared/bidi';

export interface GraphLabels {
  labelOf: (node: CycleGraphNode) => string;
  stateLabel: (node: CycleGraphNode) => string;
  subLine: (node: CycleGraphNode) => string;
}

export function useGraphLabels(doc: DocumentDetail): GraphLabels {
  const { t } = useTranslation();
  const decidedBy = new Map(
    doc.steps.filter((step) => step.revision === doc.revision && step.decision === 'approved' && step.assignee_name)
      .map((step) => [step.step_no, step.assignee_name as string]),
  );
  const holdersNow = doc.pendingHolders.map((holder) => holder.name).filter(Boolean).join(t('canvas.nameSeparator'));
  const labelOf = (node: CycleGraphNode): string => {
    if (node.ownerName) return iso(node.ownerName);
    if (node.label.startsWith('canvas.')) return t(node.label);
    if (node.ownerRole && node.label === node.ownerRole) return t(`roles.${node.ownerRole}`, { defaultValue: node.ownerRole });
    return node.label;
  };
  const stateLabel = (node: CycleGraphNode): string =>
    node.state === 'current' ? t('flow.graphCurrent')
      : node.state === 'completed' ? t('flow.graphCompleted')
        : node.state === 'not_taken' ? t('flow.graphNotTaken')
          : node.state === 'returned' ? t('flow.returned') : t('flow.graphUpcoming');
  const subLine = (node: CycleGraphNode): string => {
    const parts: string[] = [];
    if (node.stepNo !== null) parts.push(t('flow.stage', { n: node.stepNo }));
    if (node.state === 'current' && holdersNow) parts.push(iso(holdersNow));
    else if (node.state === 'completed' && node.stepNo !== null && decidedBy.has(node.stepNo)) {
      parts.push(t('flow.approvedByNoDate', { name: iso(decidedBy.get(node.stepNo)!) }));
    } else parts.push(stateLabel(node));
    return parts.join(' · ');
  };
  return { labelOf, stateLabel, subLine };
}
