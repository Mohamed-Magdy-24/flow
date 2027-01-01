import { Link } from 'react-router-dom';
import { Button, Card } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { demoTenantToggle, showsReportDownloads } from './productivityDto';
import { ImapStatusLines } from './ImapStatusLines';
import { WhatsAppCard } from './WhatsAppCard';
import { ReportFormatButtons } from './ReportFormatButtons';
import { useProductivityPage } from './useProductivityPage';
import { useAuth } from '../../shared/auth/AuthContext';

export function ProductivityPage() {
  const { can } = useAuth();
  const {
    t, i18n, rawEmail, setRawEmail, phone, setPhone, message, setMessage,
    templateParameters, setTemplateParameters, templateParameterList, templateParametersOk, manualLink,
    setup, whatsapp, whatsAppDeliveries, download, emailPaper, sendWhatsApp, status, demo, demoAction, imap, imapStatus, imapLastPoll,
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
      {showsReportDownloads(can) && <Card>
        <h2>{t('productivity.reports')}</h2>
        <p>{t('productivity.byDepartment')} <ReportFormatButtons path="/reports/departments" stem="papers-by-department" download={download} /></p>
        <p>{t('productivity.byPerson')} <ReportFormatButtons path="/reports/people" stem="papers-by-person" download={download} /></p>
        <p>{t('productivity.auditExport')} <ReportFormatButtons path="/audit-log/export" stem="audit-log" download={download} /></p>
      </Card>}
      {can('documents.create') && <Card>
        <h2>{t('productivity.emailPaper')}</h2>
        <p>{t('productivity.emailPaperHint')}</p>
        <ImapStatusLines data={imap.data} status={imapStatus} lastPoll={imapLastPoll} />
        <textarea value={rawEmail} onChange={(e) => setRawEmail(e.target.value)} rows={8} style={{ width: '100%' }} />
        <Button loading={emailPaper.isPending} disabled={!rawEmail.trim()} onClick={() => emailPaper.mutate()}>
          {t('productivity.emailPaperAction')}
        </Button>
      </Card>}
      <WhatsAppCard
        t={t} phone={phone} setPhone={setPhone} message={message} setMessage={setMessage}
        templateParameters={templateParameters} setTemplateParameters={setTemplateParameters}
        templateParameterList={templateParameterList} templateParametersOk={templateParametersOk}
        manualLink={manualLink} whatsapp={whatsapp} whatsAppDeliveries={whatsAppDeliveries}
        sendWhatsApp={sendWhatsApp} status={status}
      />
      {demo.data && (
        <Card>
          <h2>{t('productivity.demo')}</h2>
          <p>{t('productivity.demoHint')}</p>
          <p>{t('productivity.demoCount', { count: demo.data.demoDrafts })}</p>
          <p>{demo.data.demoTenant?.active ? t('productivity.demoTenantOn') : t('productivity.demoTenantOff')}</p>
          <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <Button loading={demoAction.isPending} onClick={() => demoAction.mutate('create')}>
              {t('productivity.demoCreate')}
            </Button>
            <Button variant="secondary" loading={demoAction.isPending} disabled={demo.data.demoDrafts === 0} onClick={() => demoAction.mutate('remove')}>
              {t('productivity.demoRemove')}
            </Button>
            <Button variant="secondary" loading={demoAction.isPending} onClick={() => demoAction.mutate(demoTenantToggle(demo.data))}>
              {demo.data.demoTenant?.active ? t('productivity.demoTenantTurnOff') : t('productivity.demoTenantTurnOn')}
            </Button>
          </span>
        </Card>
      )}
    </>
  );
}
