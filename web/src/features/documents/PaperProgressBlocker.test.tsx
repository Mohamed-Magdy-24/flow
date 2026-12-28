import { describe, expect, it } from 'vitest';
import { DocumentStatus } from '../../shared/api/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import '../../i18n';
import { paperProgressOf, PaperProgressBlocker } from './PaperProgressBlocker';
import type { DocumentDetail } from '../../shared/api/types';
const doc = (patch: Partial<DocumentDetail>): DocumentDetail => ({
  status: DocumentStatus.InReview, currentStep: 2,
  workflowSteps: [{ stepNo: 1 }, { stepNo: 2 }, { stepNo: 3 }, { stepNo: 4 }, { stepNo: 5 }],
  deadline: { kind: 'step', stepNo: 2, dueAt: '', hoursLeft: 50, overdue: false },
  ...patch,
} as DocumentDetail);

describe('paperProgressOf (#19)', () => {
  it('prefers the server progress/blocker figures', () => {
    expect(paperProgressOf(doc({ progress: { stage: 3, total: 5, percent: 40, daysLeft: 2, overdue: false } })))
      .toEqual({ stage: 3, total: 5, percent: 40, daysLeft: 2, overdue: false });
  });
  it('falls back to stage x/y and days left from the deadline', () => {
    expect(paperProgressOf(doc({}))).toEqual({ stage: 2, total: 5, percent: 20, daysLeft: 3, overdue: false });
  });
  it('overdue deadline counts negative days', () => {
    const overdue = doc({ deadline: { kind: 'step', stepNo: 2, dueAt: '', hoursLeft: -30, overdue: true } });
    expect(paperProgressOf(overdue)).toMatchObject({ daysLeft: -2, overdue: true });
  });
});

describe('PaperProgressBlocker forecast and waiting reason (#21/#22)', () => {
  it('shows the estimate with its basis and the reason the paper waits', () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <PaperProgressBlocker doc={doc({
          progress: { stage: 2, total: 5, percent: 20, daysLeft: null, overdue: false },
          blocker: { stage: 2, roleCode: 'cfo', holders: [], waitingHours: 3, since: null },
          forecast: { estimatedAt: '2026-12-30T10:00:00.000Z', remainingHours: 70, samples: 12, stages: [] },
          waitingReason: { reason: 'Waiting for the supplier invoice', byName: 'Dina', at: '2026-12-27T10:00:00.000Z' },
          actions: { waitingReason: false } as DocumentDetail['actions'],
        })} />
      </QueryClientProvider>,
    );
    expect(screen.getByText(/Expected to finish by/)).toBeInTheDocument();
    expect(screen.getByText(/from 12 decided stages/)).toBeInTheDocument();
    expect(screen.getByText('Waiting for the supplier invoice')).toBeInTheDocument();
  });
});
