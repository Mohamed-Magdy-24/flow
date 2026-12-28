import { useTranslation } from 'react-i18next';
import { ImapReadiness, type ImapStatusDto } from './productivityDto';

/** Mailbox poller health (#55) lines on the email-paper card: configured
 * or not, polling or off, last check, last result and last problem
 * category. The server only answers integration administrators and never
 * sends the host, user or password; anyone else sees no lines at all. */
export function ImapStatusLines({ data, status, lastPoll }: {
  data: ImapStatusDto | undefined;
  status: ImapReadiness;
  lastPoll: string | null;
}) {
  const { t } = useTranslation();
  if (!data) return null;
  return (
    <>
      {status === ImapReadiness.Polling && <p>{t('productivity.imapPolling', { seconds: data.pollSeconds })}</p>}
      {status === ImapReadiness.ConfiguredOff && <p>{t('productivity.imapConfiguredOff')}</p>}
      {status === ImapReadiness.Missing && <p>{t('productivity.imapMissing', { missing: data.missing.join(', ') })}</p>}
      {lastPoll && <p>{t('productivity.imapLastPoll', { at: lastPoll })}</p>}
      {data.lastResult && (
        <p>{t('productivity.imapLastResult', {
          created: data.lastResult.created,
          replayed: data.lastResult.replayed,
          failed: data.lastResult.failed,
        })}</p>
      )}
      {data.lastErrorCategory && (
        <p>{t('productivity.imapLastError', { category: t(`productivity.imapError.${data.lastErrorCategory}`, { defaultValue: data.lastErrorCategory }) })}</p>
      )}
    </>
  );
}
