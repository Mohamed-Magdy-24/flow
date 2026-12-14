import { useTranslation } from 'react-i18next';
import { Badge, Table, type Column } from '../../design-system/components';
import type { EtaSubmission } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';
import { submissionMessage, submissionOutcomeLabel } from './labels';

/**
 * The record of what was sent and what came back, one row per attempt.
 *
 * It is its own component so it can be rendered on its own in a test: the answer column reads as a
 * sentence in the reader's language, and the Tax Authority's own error code only ever appears inside
 * a monospaced element beside that sentence, never as the text of a column.
 */
export function EtaAttemptsTable({ rows }: { rows: EtaSubmission[] }) {
  const { t } = useTranslation();

  const columns: Column<EtaSubmission>[] = [
    { key: 'attempt', header: t('eta.attempt'), render: (r) => <span dir="ltr">#{r.attempt}</span> },
    { key: 'when', header: t('eta.when'), render: (r) => <DateText value={r.requestedAt} withTime /> },
    { key: 'environment', header: t('eta.environment'), render: (r) => (r.environment === 'production' ? t('eta.production') : t('eta.preproduction')) },
    { key: 'status', header: t('eta.httpStatus'), render: (r) => <span dir="ltr">{r.httpStatus ?? '—'}</span> },
    {
      key: 'outcome',
      header: t('eta.outcomeLabel'),
      render: (r) => (
        <Badge tone={r.outcome === 'accepted' ? 'success' : r.outcome === 'rejected' ? 'danger' : 'neutral'}>{submissionOutcomeLabel(t, r.outcome)}</Badge>
      ),
    },
    { key: 'eta', header: t('eta.etaUuid'), render: (r) => <span dir="ltr">{r.etaUuid ?? '—'}</span> },
    {
      key: 'message',
      header: t('eta.message'),
      render: (r) => (
        <>
          {submissionMessage(t, r)}
          {!r.errorMessage && r.errorCode ? (
            <>
              {' '}
              <code dir="ltr">{r.errorCode}</code>
            </>
          ) : null}
        </>
      ),
    },
  ];

  return <Table columns={columns} rows={rows} rowKey={(r) => String(r.attempt)} />;
}
