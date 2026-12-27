import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { ToastProvider } from '../../../design-system/components';
import { DestinationAdminRow } from './DestinationAdminRow';
import { DestinationPurpose, DestinationStatus, type OutboundDestinationDto } from './destinationDto';

const approve = vi.fn(async () => ({}));
const revoke = vi.fn(async () => ({}));
vi.mock('./destinationApi', () => ({
  OUTBOUND_DESTINATIONS_KEY: ['outbound-destinations'],
  destinationApi: {
    approve: (...args: unknown[]) => approve(...(args as [])),
    revoke: (...args: unknown[]) => revoke(...(args as [])),
  },
}));

function row(overrides: Partial<OutboundDestinationDto>): OutboundDestinationDto {
  return {
    id: 'd1',
    label: 'http://nav:7048/DynamicsNAV/OData',
    scheme: 'http',
    host: 'nav',
    port: 7048,
    basePath: '/DynamicsNAV/OData',
    allowPrivate: true,
    purpose: DestinationPurpose.ODataSource,
    note: null,
    requestedByName: 'Magdy',
    createdAt: '2026-12-27T00:00:00Z',
    status: DestinationStatus.Pending,
    ...overrides,
  };
}

function renderRow(destination: OutboundDestinationDto) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <ul>
          <DestinationAdminRow destination={destination} />
        </ul>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('DestinationAdminRow', () => {
  it('blocks approving a private-network address until acknowledged', async () => {
    renderRow(row({}));
    const approveButton = screen.getByRole('button', { name: 'Approve' });
    expect(approveButton).toBeDisabled();
    await userEvent.click(
      screen.getByLabelText(/I understand Flow may dial inside the local network/),
    );
    expect(approveButton).toBeEnabled();
    await userEvent.click(approveButton);
    expect(approve).toHaveBeenCalledWith('d1', true);
  });

  it('rejecting a pending row revokes it', async () => {
    renderRow(row({ allowPrivate: false }));
    expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(revoke).toHaveBeenCalledWith('d1');
  });

  it('an approved row offers revoke, not approve', () => {
    renderRow(row({ status: DestinationStatus.Approved }));
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Revoke' })).toBeInTheDocument();
  });
});
