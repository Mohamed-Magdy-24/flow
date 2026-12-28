import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import {
  whatsAppParameters, whatsAppParametersValid, whatsAppStatusText, type DemoAction, imapStatusText,
} from './productivityDto';

interface ProductivityView {
  rawEmail: string; phone: string; message: string; templateParameters: string; manualLink: string | null;
}
const INITIAL_PRODUCTIVITY: ProductivityView = {
  rawEmail: '', phone: '', message: '', templateParameters: '', manualLink: null,
};

/** Setup-assistant, report-download and WhatsApp state; ProductivityPage only renders this model. */
export function useProductivityPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const { state, setter } = useViewModelState(INITIAL_PRODUCTIVITY);
  const { rawEmail, phone, message, templateParameters, manualLink } = state;
  const setRawEmail = setter('rawEmail'); const setPhone = setter('phone');
  const setMessage = setter('message'); const setTemplateParameters = setter('templateParameters');
  const setManualLink = setter('manualLink');

  const setup = useQuery({ queryKey: ['setup-assistant'], queryFn: () => queries.setupAssistant() });
  const whatsapp = useQuery({ queryKey: ['whatsapp-status'], queryFn: () => queries.whatsappStatus() });
  // Delivery receipts (#63): announcement senders only, so the list simply
  // does not appear for anyone else (like demo data).
  const whatsAppDeliveries = useQuery({
    queryKey: ['whatsapp-deliveries'],
    queryFn: () => queries.whatsappDeliveries(),
    retry: false,
  });
  // Mailbox poller health (#55): integration administrators only, so the
  // status lines simply do not appear for anyone else (like demo data).
  const imap = useQuery({
    queryKey: ['email-imap-status'],
    queryFn: () => queries.imapStatus(),
    retry: false,
  });
  // Demo data (#51): the status read only succeeds for a top approver, so
  // the card simply does not appear for anyone else.
  const queryClient = useQueryClient();
  const demo = useQuery({
    queryKey: ['demo-data'],
    queryFn: () => queries.demoData(),
    retry: false,
  });
  const demoAction = useMutation({
    mutationFn: (action: DemoAction) => queries.demoDataAction(action),
    onSuccess: () => {
      toast('success', t('productivity.demoDone'));
      void queryClient.invalidateQueries({ queryKey: ['demo-data'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const download = useMutation({
    mutationFn: (target: { url: string; fileName: string }) => queries.downloadReportTarget(target),
    onError: (e) => toast('error', apiError(e)),
  });
  const emailPaper = useMutation({
    mutationFn: () => queries.emailPaper(rawEmail),
    onSuccess: () => { setRawEmail(''); toast('success', t('productivity.emailPaperDone')); },
    onError: (e) => toast('error', apiError(e)),
  });
  const sendWhatsApp = useMutation({
    mutationFn: () => queries.whatsappSend(phone, message, whatsAppParameters(templateParameters)),
    onSuccess: (r) => {
      setManualLink(r.manualLink);
      if (r.sent) toast('success', t('productivity.whatsappSent'));
      void queryClient.invalidateQueries({ queryKey: ['whatsapp-deliveries'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const status = whatsAppStatusText(whatsapp.data);
  const templateParameterList = whatsAppParameters(templateParameters);
  const templateParametersOk = whatsAppParametersValid(templateParameterList);
  const imapStatus = imapStatusText(imap.data);
  const imapLastPoll = imap.data?.lastPollAt
    ? new Date(imap.data.lastPollAt).toLocaleString(i18n.language)
    : null;
  return {
    t, i18n, rawEmail, setRawEmail, phone, setPhone, message, setMessage,
    templateParameters, setTemplateParameters, templateParameterList, templateParametersOk, manualLink,
    setup, whatsapp, whatsAppDeliveries, download, emailPaper, sendWhatsApp, status, demo, demoAction, imap, imapStatus, imapLastPoll,
  };
}
