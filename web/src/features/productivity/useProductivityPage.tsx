import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, useToast } from '../../design-system/components';
import { api, downloadFile } from '../../shared/api/client';
import { useApiError } from '../../shared/hooks/useApiError';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { REPORT_FORMATS, reportDownload, whatsAppStatusText, type ReportFormat, type SetupStateDto, type WhatsAppStatusDto } from './productivityDto';

interface WhatsAppSendResult { sent: boolean; manualLink: string | null }

interface ProductivityView { rawEmail: string; phone: string; message: string; manualLink: string | null }
const INITIAL_PRODUCTIVITY: ProductivityView = { rawEmail: '', phone: '', message: '', manualLink: null };

/** Setup-assistant, report-download and WhatsApp state; ProductivityPage only renders this model. */
export function useProductivityPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const { state, setter } = useViewModelState(INITIAL_PRODUCTIVITY);
  const { rawEmail, phone, message, manualLink } = state;
  const setRawEmail = setter('rawEmail'); const setPhone = setter('phone');
  const setMessage = setter('message'); const setManualLink = setter('manualLink');

  const setup = useQuery({ queryKey: ['setup-assistant'], queryFn: () => api<SetupStateDto>('/setup-assistant') });
  const whatsapp = useQuery({ queryKey: ['whatsapp-status'], queryFn: () => api<WhatsAppStatusDto>('/productivity/whatsapp/status') });

  const download = useMutation({
    mutationFn: (target: { url: string; fileName: string }) => downloadFile(target.url, target.fileName),
    onError: (e) => toast('error', apiError(e)),
  });
  const emailPaper = useMutation({
    mutationFn: () => api('/productivity/email-paper', { method: 'POST', body: { rawEmail } }),
    onSuccess: () => { setRawEmail(''); toast('success', t('productivity.emailPaperDone')); },
    onError: (e) => toast('error', apiError(e)),
  });
  const sendWhatsApp = useMutation({
    mutationFn: () => api<WhatsAppSendResult>('/productivity/whatsapp/send', { method: 'POST', body: { phone, message, parameters: [] } }),
    onSuccess: (r) => {
      setManualLink(r.manualLink);
      if (r.sent) toast('success', t('productivity.whatsappSent'));
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const formatButtons = (path: string, stem: string) => (
    <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
      {REPORT_FORMATS.map((format: ReportFormat) => (
        <Button key={format} variant="secondary" loading={download.isPending} onClick={() => download.mutate(reportDownload(path, format, stem))}>
          {format.toUpperCase()}
        </Button>
      ))}
    </span>
  );

  const status = whatsAppStatusText(whatsapp.data);
  return {
    t, i18n, rawEmail, setRawEmail, phone, setPhone, message, setMessage, manualLink,
    setup, whatsapp, download, emailPaper, sendWhatsApp, formatButtons, status,
  };
}
