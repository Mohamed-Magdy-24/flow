import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { DocumentStatus, type DocumentDetail } from '../../shared/api/types';
import { Timeline } from './DocumentDetailPage/Timeline';

const queriesMock = vi.hoisted(() => ({ documentSignatureBlob: vi.fn() }));
vi.mock('../../shared/api/queries', () => ({ queries: queriesMock }));

const doc = {
  id: '11111111-1111-1111-1111-111111111111',
  status: DocumentStatus.Approved,
  currentStep: 1,
  revision: 1,
  pendingHolders: [],
  pendingHoldersOpen: false,
  workflowSteps: [{ stepNo: 1, roleCode: 'gm' }],
  steps: [{
    step_no: 1, revision: 1, decision: 'approved', comment: null, decided_at: '2026-12-02T09:00:00.000Z',
    assignee_name: 'The GM', signer_name: 'The GM', signer_public_id: 'FL-2', signed: true, branch_side: null,
  }],
} as unknown as DocumentDetail;

const renderTimeline = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <Timeline doc={doc} />
  </QueryClientProvider>,
);

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  queriesMock.documentSignatureBlob.mockResolvedValue('data:image/png;base64,AAAA');
});

/**
 * His section 15: "Signatures appear under the name fields (the GM's signature under the GM, and so
 * on)". The mark belongs with the name, not in a column of its own.
 */
describe('the signature on the paper timeline', () => {
  it('sits in the same cell as the name that gave it', async () => {
    const { container } = renderTimeline();
    const image = await screen.findByAltText('FL-2');
    const cell = image.closest('td')!;
    expect(cell.textContent).toContain('The GM');
    expect(cell.querySelector('.detail-by')).toBeTruthy();
    expect(container.querySelectorAll('td')).toHaveLength(5);
  });

  it('keeps no signature column of its own', async () => {
    renderTimeline();
    await screen.findByAltText('FL-2');
    expect(screen.queryByRole('columnheader', { name: 'Signature' })).toBeNull();
  });

  it('says a decided stage was not signed, under the name', async () => {
    const unsigned = {
      ...doc,
      steps: [{ ...doc.steps[0]!, signed: false }],
    } as unknown as DocumentDetail;
    queriesMock.documentSignatureBlob.mockResolvedValue(null);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Timeline doc={unsigned} />
      </QueryClientProvider>,
    );
    const note = await screen.findByText('No signature');
    expect(note.closest('.detail-by')).toBeTruthy();
  });
});
