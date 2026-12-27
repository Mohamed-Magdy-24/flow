import type { DocumentListItem } from '../../../shared/api/types';

/** Pipeline columns: papers grouped by stage, longest-waiting first in each column. */
export function groupPipelineByStage(items: DocumentListItem[]): Map<number, DocumentListItem[]> {
  const byStage = new Map<number, DocumentListItem[]>();
  for (const doc of items) {
    const stage = doc.currentStep ?? 0;
    byStage.set(stage, [...(byStage.get(stage) ?? []), doc]);
  }
  for (const docs of byStage.values()) {
    docs.sort((a, b) => (a.stepAssignedAt ?? a.updatedAt).localeCompare(b.stepAssignedAt ?? b.updatedAt));
  }
  return byStage;
}
