import { useTranslation } from 'react-i18next';
import { useAuth } from '../../shared/auth/AuthContext';
import { Bell, BellOff, Pause, Play, Printer, Repeat, Trash2 } from 'lucide-react';
import { Button, Card, Select } from '../../design-system/components';
import { QrCode } from '../account/TwoFactorCard/QrCode';
import './PaperExtrasPanel.css';
import { usePaperExtras } from './usePaperExtras';

const CADENCES = ['weekly', 'monthly', 'quarterly', 'yearly'] as const;

/**
 * Beside-the-paper suggestions: follow (#40), amount in words (#52), a printable QR label
 * (#53) and making this paper recurring (#54). One extras read feeds the first three; the
 * recurring list is the reader's own rules.
 */
export function PaperExtrasPanel({ documentId }: { documentId: string }) {
  const { t, i18n } = useTranslation();
  // A recurring rule raises papers on a schedule, so it is offered to whoever may create a paper at
  // all - the same question the top bar's New button asks. Pausing or deleting a rule changes what
  // that person set up, so it follows the same capability rather than being offered to a reader.
  const { can } = useAuth();
  const maySetRecurring = can('documents.create');
  const { cadence, setCadence, extras, recurring, follow, makeRecurring, toggleRecurring, deleteRecurring } =
    usePaperExtras(documentId);
  if (!extras.data) return null;
  const data = extras.data;
  const words = data.amountWords ? (i18n.language === 'ar' ? data.amountWords.ar : data.amountWords.en) : null;
  return (
    <Card className="extras">
      <div className="extras__row">
        <Button variant={data.following ? 'primary' : 'secondary'} size="sm"
          aria-pressed={data.following} loading={follow.isPending}
          onClick={() => follow.mutate(!data.following)}>
          {data.following ? <BellOff size={14} /> : <Bell size={14} />}
          {data.following ? t('detail.extras.unfollow') : t('detail.extras.follow')}
        </Button>
        <span className="extras__hint">{t('detail.extras.followers', { count: data.followerCount })}</span>
      </div>
      {words && (
        <p className="extras__words"><span>{t('detail.extras.amountWords')}</span>{words}</p>
      )}
      <div className="extras__qr">
        <QrCode modules={data.qr.modules} label={t('detail.extras.qr')} />
        <div>
          <p className="extras__hint">{t('detail.extras.qrHint')}</p>
          <p className="extras__number">{data.qr.number ?? ''}</p>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer size={14} />{t('detail.extras.qrPrint')}
          </Button>
        </div>
      </div>
      {maySetRecurring && <div className="extras__row">
        <Select label={t('detail.extras.recurring')} optional value={cadence} onChange={(e) => setCadence(e.target.value)}>
          {CADENCES.map((c) => <option key={c} value={c}>{t(`detail.extras.cadence.${c}`)}</option>)}
        </Select>
        <Button variant="secondary" size="sm" loading={makeRecurring.isPending} onClick={() => makeRecurring.mutate()}>
          <Repeat size={14} />{t('detail.extras.recurringMake')}
        </Button>
      </div>}
      {maySetRecurring && (recurring.data?.items.length ?? 0) > 0 && (
        <ul className="extras__rules">
          {recurring.data!.items.map((rule) => (
            <li key={rule.id}>
              <span>{i18n.language === 'ar' ? rule.typeNameAr : rule.typeNameEn} · {rule.summary}</span>
              <span className="extras__hint">
                {t(`detail.extras.cadence.${rule.cadence}`)} · {new Date(rule.nextRunAt).toLocaleDateString(i18n.language)}
                {rule.active ? '' : ` · ${t('detail.extras.paused')}`}
              </span>
              <Button variant="ghost" size="sm" aria-label={rule.active ? t('detail.extras.pause') : t('detail.extras.resume')}
                onClick={() => toggleRecurring.mutate(rule)}>
                {rule.active ? <Pause size={14} /> : <Play size={14} />}
              </Button>
              <Button variant="ghost" size="sm" aria-label={t('detail.extras.delete')}
                onClick={() => deleteRecurring.mutate(rule.id)}>
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
