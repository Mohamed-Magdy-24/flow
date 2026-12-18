import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { SignatureCard } from './SignatureCard';

const apiMock = vi.hoisted(() => vi.fn());
const fetchBlobUrlMock = vi.hoisted(() => vi.fn());
vi.mock('../../shared/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../shared/api/client')>();
  return { ...actual, api: apiMock, fetchBlobUrl: fetchBlobUrlMock };
});

const extractMock = vi.hoisted(() => vi.fn());
vi.mock('../documents/signatureImage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../documents/signatureImage')>();
  return { ...actual, extractSignatureFromFile: extractMock };
});

const EXTRACTED = 'data:image/png;base64,EXTRACTED-SIGNATURE-ONLY';

const signatures = [
  { id: 'sig-formal', label: 'Formal', mime: 'image/png', sizeBytes: 1234, isActive: true, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' },
  { id: 'sig-quick', label: 'Quick', mime: 'image/png', sizeBytes: 2345, isActive: false, createdAt: '2026-12-10T10:00:00.000Z', updatedAt: '2026-12-10T10:00:00.000Z' },
];

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SignatureCard />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  // The pad's draw canvas has no rasteriser in jsdom; a null context is all it needs here.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  apiMock.mockImplementation(async (path: string) => {
    if (path === '/me/signatures') return { items: signatures };
    return {};
  });
  fetchBlobUrlMock.mockImplementation(async (path: string) => `blob:${path}`);
  extractMock.mockResolvedValue({ mime: 'image/png', data: EXTRACTED, width: 900, height: 240, bytes: 40_000 });
});

describe('managing several signatures', () => {
  it('lists every signature with the active one badged and its extracted image shown', async () => {
    renderCard();
    expect(await screen.findByText('Formal')).toBeInTheDocument();
    expect(screen.getByText('Quick')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText(/this is the signature your approvals carry/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Formal' })).toHaveAttribute('src', 'blob:/me/signatures/sig-formal/image'),
    );
    expect(screen.getByRole('img', { name: 'Quick' })).toHaveAttribute('src', 'blob:/me/signatures/sig-quick/image');
  });

  it('activates the chosen signature for approvals', async () => {
    renderCard();
    await screen.findByText('Quick');
    await userEvent.click(screen.getByRole('button', { name: 'Use for approvals' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/me/signatures/sig-quick/activate', { method: 'POST', body: {} }),
    );
  });

  it('deletes a signature only after confirmation', async () => {
    renderCard();
    await screen.findByText('Quick');
    const deleteButtons = screen.getAllByRole('button', { name: 'Delete' });
    await userEvent.click(deleteButtons[1]!);
    expect(apiMock).not.toHaveBeenCalledWith('/me/signatures/sig-quick', { method: 'DELETE' });
    await userEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/me/signatures/sig-quick', { method: 'DELETE' }),
    );
  });

  it('adds a signature from a photo storing only the extraction, named and activated', async () => {
    renderCard();
    await screen.findByText('Formal');
    fireEvent.click(screen.getByRole('button', { name: 'Upload a picture' }));
    const file = new File(['the whole photograph'], 'paper.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Upload a picture'), { target: { files: [file] } });
    // Preview shows the extracted signature only.
    expect(await screen.findByRole('img', { name: 'Your signature' })).toHaveAttribute('src', EXTRACTED);
    await userEvent.type(screen.getByLabelText(/Name \(optional\)/), 'Board');
    await userEvent.click(screen.getByRole('button', { name: 'Add signature' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/me/signatures', {
        method: 'POST',
        body: { mime: 'image/png', data: EXTRACTED, label: 'Board', activate: true },
      }),
    );
  });

  it('renames a signature through PATCH', async () => {
    renderCard();
    await screen.findByText('Quick');
    await userEvent.click(screen.getAllByRole('button', { name: 'Rename' })[1]!);
    const input = screen.getByDisplayValue('Quick');
    await userEvent.clear(input);
    await userEvent.type(input, 'Fast');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/me/signatures/sig-quick', { method: 'PATCH', body: { label: 'Fast' } }),
    );
  });

  it('replaces a signature picture through PATCH, keeping its label', async () => {
    renderCard();
    await screen.findByText('Formal');
    await userEvent.click(screen.getAllByRole('button', { name: 'Replace picture' })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Upload a picture' }));
    const file = new File(['the whole photograph'], 'paper.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Upload a picture'), { target: { files: [file] } });
    expect(await screen.findByRole('img', { name: 'Your signature' })).toHaveAttribute('src', EXTRACTED);
    const replaceButtons = screen.getAllByRole('button', { name: 'Replace picture' });
    await userEvent.click(replaceButtons[replaceButtons.length - 1]!);
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/me/signatures/sig-formal', {
        method: 'PATCH',
        body: { signature: { mime: 'image/png', data: EXTRACTED } },
      }),
    );
  });

  it('omits the label instead of sending label: null when unnamed', async () => {
    renderCard();
    await screen.findByText('Formal');
    fireEvent.click(screen.getByRole('button', { name: 'Upload a picture' }));
    const file = new File(['the whole photograph'], 'paper.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Upload a picture'), { target: { files: [file] } });
    expect(await screen.findByRole('img', { name: 'Your signature' })).toHaveAttribute('src', EXTRACTED);
    await userEvent.click(screen.getByRole('button', { name: 'Add signature' }));
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/me/signatures', {
        method: 'POST',
        body: { mime: 'image/png', data: EXTRACTED, activate: true },
      }),
    );
  });
});
