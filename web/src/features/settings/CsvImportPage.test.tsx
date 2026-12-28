import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { ToastProvider } from '../../design-system/components';
import { CsvImportPage } from './CsvImportPage';
import { CsvImportRowStatus } from './CsvImportReport';

const apiMock = vi.hoisted(() => vi.fn());
vi.mock('../../shared/api/client', () => ({ api: apiMock, ApiError: class extends Error {} }));
vi.mock('../../shared/auth/AuthContext', () => ({
  useAuth: () => ({ can: (action: string) => action === 'manageUserRoles' || action === 'documents.create' }),
}));

const renderPage = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
    <ToastProvider><MemoryRouter><CsvImportPage /></MemoryRouter></ToastProvider>
  </QueryClientProvider>,
);

const report = (dryRun: boolean) => ({
  kind: 'users', dryRun, total: 2, ready: dryRun ? 1 : 0, created: dryRun ? 0 : 1, failed: 1,
  rows: [
    { line: 2, label: 'sara@example.com', status: dryRun ? CsvImportRowStatus.Ready : CsvImportRowStatus.Created, errors: [], warnings: [] },
    { line: 3, label: '', status: CsvImportRowStatus.Error, errors: [{ field: 'email', message: 'Not a valid email address' }], warnings: [] },
  ],
});

beforeEach(() => {
  vi.clearAllMocks();
  apiMock.mockImplementation((_path: string, opts: { body: { dryRun: boolean } }) =>
    Promise.resolve(report(opts.body.dryRun)));
});

describe('CsvImportPage (#60)', () => {
  it('previews per line, then commits the ready rows with an idempotency key', async () => {
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MemoryRouter>
            <CsvImportPage />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );
    await userEvent.type(
      screen.getByLabelText(/paste the csv/i),
      'email,full_name\nsara@example.com,Sara Adel\nbad,Bad Row',
    );
    await userEvent.click(screen.getByRole('button', { name: /check the file/i }));
    await waitFor(() => expect(screen.getByText('sara@example.com')).toBeTruthy());
    expect(screen.getByText(/email: Not a valid email address/)).toBeTruthy();
    expect(apiMock).toHaveBeenCalledWith('/csv-import', expect.objectContaining({
      body: expect.objectContaining({ kind: 'users', dryRun: true }),
    }));

    await userEvent.click(screen.getByRole('button', { name: /import the ready rows/i }));
    await waitFor(() => expect(screen.getByText(/what this import did/i)).toBeTruthy());
    expect(apiMock).toHaveBeenLastCalledWith('/csv-import', expect.objectContaining({
      body: expect.objectContaining({ kind: 'users', dryRun: false }),
      idempotencyKey: expect.any(String),
    }));
  });
  it('sends a picked Excel file as xlsxBase64, never as garbled CSV text', async () => {
    renderPage();
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);
    const file = new File([bytes], 'old-papers.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await userEvent.upload(screen.getByLabelText(/csv, excel.*or pdf/i), file);
    await waitFor(() => expect(screen.getByText(/old-papers\.xlsx/)).toBeTruthy());
    await userEvent.click(screen.getByRole('button', { name: /check the file/i }));
    await waitFor(() => expect(apiMock).toHaveBeenCalled());
    const body = apiMock.mock.calls[0]![1].body;
    expect(body).toEqual({ kind: 'users', xlsxBase64: btoa(String.fromCharCode(...bytes)), dryRun: true });
  });

  it('sends a picked PDF as pdfBase64 through preview, then commits with an idempotency key', async () => {
    renderPage();
    const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const file = new File([bytes], 'old-papers.pdf', { type: 'application/pdf' });
    const picker = screen.getByLabelText(/csv, excel.*or pdf/i);
    expect(picker.getAttribute('accept')).toContain('.pdf');
    expect(picker.getAttribute('accept')).toContain('application/pdf');
    await userEvent.upload(picker, file);
    await waitFor(() => expect(screen.getByText(/old-papers\.pdf/)).toBeTruthy());
    await userEvent.click(screen.getByRole('button', { name: /check the file/i }));
    await waitFor(() => expect(screen.getByText('sara@example.com')).toBeTruthy());
    const pdfBase64 = btoa(String.fromCharCode(...bytes));
    expect(apiMock).toHaveBeenCalledWith('/csv-import', expect.objectContaining({
      body: { kind: 'users', pdfBase64, dryRun: true },
    }));
    await userEvent.click(screen.getByRole('button', { name: /import the ready rows/i }));
    await waitFor(() => expect(screen.getByText(/what this import did/i)).toBeTruthy());
    expect(apiMock).toHaveBeenLastCalledWith('/csv-import', expect.objectContaining({
      body: { kind: 'users', pdfBase64, dryRun: false },
      idempotencyKey: expect.any(String),
    }));
  });

  it('refuses an unsupported pick with a clear sentence and sends nothing', async () => {
    renderPage();
    const file = new File(['old'], 'old-papers.xls', { type: 'application/vnd.ms-excel' });
    await userEvent.upload(screen.getByLabelText(/csv, excel.*or pdf/i), file, { applyAccept: false });
    await waitFor(() => expect(screen.getByText(/other files cannot be imported/i)).toBeTruthy());
    expect(apiMock).not.toHaveBeenCalled();
  });

  it('refuses a PDF over the 1 MB cap before sending anything', async () => {
    renderPage();
    const file = new File(['%PDF-1.7'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'size', { value: 1_048_577 });
    await userEvent.upload(screen.getByLabelText(/csv, excel.*or pdf/i), file);
    await waitFor(() => expect(screen.getByText(/larger than 1 MB/i)).toBeTruthy());
    expect(apiMock).not.toHaveBeenCalled();
  });

  it('pasting CSV after a PDF pick sends only the CSV source', async () => {
    renderPage();
    const file = new File(['%PDF-1.7'], 'old-papers.pdf', { type: 'application/pdf' });
    await userEvent.upload(screen.getByLabelText(/csv, excel.*or pdf/i), file);
    await waitFor(() => expect(screen.getByText(/old-papers\.pdf/)).toBeTruthy());
    await userEvent.type(screen.getByLabelText(/paste the csv/i), 'a,b');
    await userEvent.click(screen.getByRole('button', { name: /check the file/i }));
    await waitFor(() => expect(apiMock).toHaveBeenCalled());
    expect(apiMock.mock.calls[0]![1].body).toEqual({ kind: 'users', csv: 'a,b', dryRun: true });
  });
});
