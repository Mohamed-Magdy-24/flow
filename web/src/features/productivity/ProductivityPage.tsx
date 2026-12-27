import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Card, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api, downloadFile } from '../../shared/api/client';
import { useApiError } from '../../shared/hooks/useApiError';
import { REPORT_FORMATS, reportDownload, whatsAppStatusText, type ReportFormat, type SetupStateDto, type WhatsAppStatusDto } from './productivityDto';

interface WhatsAppSendResult { sent: boolean; manualLink: string | null }

export function ProductivityPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const [rawEmail, setRawEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [manualLink, setManualLink] = useState<string | null>(null);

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
  return (
    <>
      <PageHeader title={t('productivity.title')} />
      <Card>
        <h2>{t('productivity.setup')}</h2>
        {setup.data && (
          <>
            <p>{setup.data.ready ? t('productivity.setupReady') : t('productivity.setupProgress', { percent: setup.data.percentComplete })}</p>
            <ul>
              {setup.data.steps.map((step) => (
                <li key={step.key}>
                  {step.done ? '✓' : '○'}{' '}
                  <Link to={step.path}>{i18n.language.startsWith('ar') ? step.titleAr : step.titleEn}</Link>
                  {' — '}{step.done ? t('productivity.done') : t('productivity.pending')}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      <Card>
        <h2>{t('productivity.reports')}</h2>
        <p>{t('productivity.byDepartment')} {formatButtons('/reports/departments', 'papers-by-department')}</p>
        <p>{t('productivity.byPerson')} {formatButtons('/reports/people', 'papers-by-person')}</p>
        <p>{t('productivity.auditExport')} {formatButtons('/audit-log/export', 'audit-log')}</p>
      </Card>
      <Card>
        <h2>{t('productivity.emailPaper')}</h2>
        <p>{t('productivity.emailPaperHint')}</p>
        <textarea value={rawEmail} onChange={(e) => setRawEmail(e.target.value)} rows={8} style={{ width: '100%' }} />
        <Button loading={emailPaper.isPending} disabled={!rawEmail.trim()} onClick={() => emailPaper.mutate()}>
          {t('productivity.emailPaperAction')}
        </Button>
      </Card>
      <Card>
        <h2>{t('productivity.whatsapp')}</h2>
        {status === 'ready' && <p>{t('productivity.whatsappReady')}</p>}
        {status === 'missing' && <p>{t('productivity.whatsappMissing', { missing: (whatsapp.data?.missing ?? []).join(', ') })}</p>}
        <label>{t('productivity.whatsappPhone')}<input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" /></label>
        <label>{t('productivity.whatsappMessage')}<input value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <Button loading={sendWhatsApp.isPending} disabled={!phone.trim() || !message.trim()} onClick={() => sendWhatsApp.mutate()}>
          {t('productivity.whatsappSend')}
        </Button>
        {manualLink && <p><a href={manualLink} target="_blank" rel="noreferrer">{t('productivity.whatsappLink')}</a></p>}
      </Card>
    </>
  );
}
