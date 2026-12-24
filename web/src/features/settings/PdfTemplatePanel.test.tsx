import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { PdfTemplatePanel } from './PdfTemplatePanel';

const ocrField = {
  key: 'manager',
  label: 'Manager',
  kind: 'signature',
  page: 0,
  x: 60,
  y: 600,
  width: 200,
  height: 70,
  source: 'box',
  confidence: 0.92,
  norm: { x: 0.1, y: 0.2, width: 0.34, height: 0.08 },
  roleCode: null,
};

const apiMock = vi.fn(async (path: string, init?: { method?: string; body?: unknown }) => {
  if (init?.method === 'PUT') return { ok: true };
  return {
    fileName: 'paper.jpg',
    fields: [ocrField],
    printOffsetX: 0,
    printOffsetY: 0,
    pages: [{ width: 595, height: 842 }],
  };
});

vi.mock('../../shared/api/client', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../shared/api/client')>();
  return {
    ...original,
    api: (...args: Parameters<typeof apiMock>) => apiMock(...args),
    uploadFile: vi.fn(async () => ({ fileName: 'paper.jpg', kind: 'scan', ocr: true, fields: [ocrField], pages: [{ width: 595, height: 842 }] })),
    fetchBlobUrl: vi.fn(async () => 'blob:page'),
  };
});

describe('PdfTemplatePanel with OCR proposals', () => {
  it('shows the proposed signature box on the page preview with its confidence, and saves the adjusted map', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PdfTemplatePanel typeId="type-1" stageRoles={['dept_manager']} />
      </QueryClientProvider>,
    );
    // The proposed box sits on the preview at its normalized rectangle.
    const rect = await screen.findByRole('button', { name: 'Manager' });
    expect(rect).toHaveStyle({ left: '10%', top: '20%', width: '34%', height: '8%' });
    expect(screen.getByText(/92%/)).toBeInTheDocument();

    // Adjusting the width numerically is part of the saved map.
    const width = screen.getByLabelText(/Width \(pt\)/);
    await userEvent.clear(width);
    await userEvent.type(width, '220');
    await userEvent.click(screen.getByRole('button', { name: /Save field map/ }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith(expect.stringContaining('/map'), expect.anything()));
    const put = apiMock.mock.calls.find((c) => c[1]?.method === 'PUT')!;
    const body = put[1]!.body as { fields: { width: number; source: string }[] };
    expect(body.fields[0]!.width).toBe(220);
    expect(body.fields[0]!.source).toBe('box');
  });
});
