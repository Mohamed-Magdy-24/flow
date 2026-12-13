import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../../i18n';
import { FlowView } from './FlowView';
import type { DocumentDetail } from '../../shared/api/types';

const doc = {
  id: 'doc-1',
  number: 'CDV-F1-2026-00007',
  typeCode: 'CDV',
  siteCode: 'F1',
  siteId: 'site-1',
  creatorName: 'Hana Employee',
  createdAt: '2026-12-13T10:00:00.000Z',
  status: 'IN_REVIEW',
  currentStep: 2,
  stepRole: 'factory_manager',
  stepTotal: 3,
  summary: 'Spare parts',
  amount: '1500.00',
  currency: 'EGP',
  payload: { section: 'Maintenance' },
  version: 3,
  revision: 1,
  returnedComment: null,
  actions: { approve: true, receive: false, return: true, relay: false, edit: false, submit: false, withdraw: false, purchase: false, pay: false, cancel: false },
  payment: null,
  onBehalfOfName: null,
  pendingHolders: [],
  steps: [
    { step_no: 1, revision: 1, decision: 'approved', comment: null, decided_at: '2026-12-13T11:00:00.000Z', assignee_name: 'Dina Department Manager', on_behalf_name: null, signed: true },
    { step_no: 2, revision: 1, decision: null, comment: null, decided_at: null, assignee_name: null, on_behalf_name: null },
  ],
  handover: [],
  workflowSteps: [
    { stepNo: 1, roleCode: 'dept_manager', returnTo: 'creator', requiresSignature: true },
    { stepNo: 2, roleCode: 'factory_manager', returnTo: 'creator', requiresSignature: false },
    { stepNo: 3, roleCode: 'cfo', returnTo: 'accounts_admin', requiresSignature: false },
  ],
  statuses: [],
  currentStatus: null,
  signatureRequired: true,
} as unknown as DocumentDetail;

describe('the flow view', () => {
  it('draws one card per stage of the document cycle, from the document itself', () => {
    render(<FlowView doc={doc} lang="en" />);
    expect(screen.getAllByText(/Stage [123]/)).toHaveLength(3);
    expect(screen.getAllByText('CDV-F1-2026-00007').length).toBeGreaterThan(0);
    expect(screen.getByText('F1')).toBeTruthy();
    expect(screen.getByText('Maintenance')).toBeTruthy();
  });

  it('marks the approved stage, the stage waiting now, and the signature the stage asks for', () => {
    const { container } = render(<FlowView doc={doc} lang="en" />);
    expect(container.querySelectorAll('.flow__stage--done')).toHaveLength(1);
    expect(container.querySelectorAll('.flow__stage--current')).toHaveLength(1);
    expect(container.textContent).toContain('Approved by');
    expect(screen.getByText('Waiting here now')).toBeTruthy();
    expect(container.querySelectorAll('.flow__mark')).toHaveLength(2);
  });
});
