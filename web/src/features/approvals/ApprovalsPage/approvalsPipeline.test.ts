import { describe, expect, it } from 'vitest';
import type { DocumentListItem } from '../../../shared/api/types';
import { groupPipelineByStage } from './approvalsPipeline';

const doc = (id: string, currentStep: number | null, stepAssignedAt: string): DocumentListItem => ({
  id, currentStep, stepAssignedAt, updatedAt: stepAssignedAt,
} as DocumentListItem);

describe('groupPipelineByStage', () => {
  it('groups by stage with longest-waiting first', () => {
    const grouped = groupPipelineByStage([
      doc('b', 2, '2026-12-02T00:00:00Z'),
      doc('a', 2, '2026-12-01T00:00:00Z'),
      doc('c', null, '2026-12-03T00:00:00Z'),
    ]);
    expect(grouped.get(2)?.map((d) => d.id)).toEqual(['a', 'b']);
    expect(grouped.get(0)?.map((d) => d.id)).toEqual(['c']);
  });
});
