import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Card, EmptyState, Textarea } from '../../../design-system/components';

function BreakGlassCard({ reason, pending, onReason, onOpen }: {
  reason: string; pending: boolean; onReason: (reason: string) => void; onOpen: () => void;
}) {
  const { t } = useTranslation();
  return <Card>
    <h3 className="card__title">{t('granular.glassTitle')}</h3>
    <p style={{ color: 'var(--color-text-muted)' }}>{t('granular.glassBody')}</p>
    <Textarea label={t('granular.reason')} required hint={t('granular.reasonHint')} value={reason} onChange={(e) => onReason(e.target.value)} maxLength={1000} />
    <div style={{ marginBlockStart: 'var(--space-3)' }}>
      <Button variant="danger" disabled={reason.trim().length < 10} loading={pending} onClick={onOpen}>{t('granular.glassOpen')}</Button>
    </div>
  </Card>;
}

/** The paper could not be read: the error, a way back, and break-glass for those allowed it. */
export function DocumentDetailErrorState({ title, canBreakGlass, reason, pending, onReason, onOpen }: {
  title: string; canBreakGlass: boolean; reason: string; pending: boolean;
  onReason: (reason: string) => void; onOpen: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
      <EmptyState tone="error" title={title} action={<Link className="btn btn--secondary" to="/documents">{t('nav.myDocuments')}</Link>} />
      {canBreakGlass && (
        <BreakGlassCard reason={reason} pending={pending} onReason={onReason} onOpen={onOpen} />
      )}
    </div>
  );
}
