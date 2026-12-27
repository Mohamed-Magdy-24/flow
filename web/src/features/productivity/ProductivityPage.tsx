import { Link } from 'react-router-dom';
import { Button, Card } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { WhatsAppReadiness } from './productivityDto';
import { useProductivityPage } from './useProductivityPage';

export function ProductivityPage() {
  const {
    t, i18n, rawEmail, setRawEmail, phone, setPhone, message, setMessage, manualLink,
    setup, whatsapp, emailPaper, sendWhatsApp, formatButtons, status,
  } = useProductivityPage();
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
        {status === WhatsAppReadiness.Ready && <p>{t('productivity.whatsappReady')}</p>}
        {status === WhatsAppReadiness.Missing && <p>{t('productivity.whatsappMissing', { missing: (whatsapp.data?.missing ?? []).join(', ') })}</p>}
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
