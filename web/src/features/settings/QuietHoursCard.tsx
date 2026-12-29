import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, Card, SkeletonRows, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { DateText } from '../../shared/DateText';
import { useApiError } from '../../shared/hooks/useApiError';
import { useViewModelState } from '../../shared/hooks/useViewModelState';

const toTime = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const toMinute = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * Quiet hours and snooze (#23): push and live pings are held, the
 * notification itself still lands in the list. The window is read in this
 * device's time zone, which is sent with the save so the server holds the
 * same hours the person picked.
 */
export function QuietHoursCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const quiet = useQuery({ queryKey: ['quiet-hours'], queryFn: queries.quietHours });
  const { state, setter } = useViewModelState<{ start: string | null; end: string | null; digest: number | null }>({ start: null, end: null, digest: null });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['quiet-hours'] });
  const save = useMutation({
    mutationFn: (enabled: boolean) => queries.setQuietHours({
      enabled,
      startMinute: toMinute(state.start ?? toTime(quiet.data?.startMinute ?? 1320)),
      endMinute: toMinute(state.end ?? toTime(quiet.data?.endMinute ?? 420)),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      digestMinutes: state.digest ?? quiet.data?.digestMinutes ?? 0,
    }),
    onSuccess: async () => { toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const snooze = useMutation({
    mutationFn: (until: string | null) => queries.setSnooze(until),
    onSuccess: async () => { toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });

  if (quiet.isLoading) return <Card><SkeletonRows label={t('common.loading')} /></Card>;
  const data = quiet.data;
  const snoozed = data?.snoozedUntil && new Date(data.snoozedUntil).getTime() > Date.now();
  return (
    <Card>
      <h3 className="card__title">{t('notifprefs.quiet.title')}</h3>
      <p className="account__hint">{t('notifprefs.quiet.hint')}</p>
      <QuietHoursWindowFields
        enabled={data?.enabled ?? false}
        start={state.start ?? toTime(data?.startMinute ?? 1320)}
        end={state.end ?? toTime(data?.endMinute ?? 420)}
        saving={save.isPending}
        onEnabledChange={(enabled) => save.mutate(enabled)}
        onStartChange={(start) => setter('start')(start)}
        onEndChange={(end) => setter('end')(end)}
        onSave={() => save.mutate(data?.enabled ?? true)}
      />
      <div className="quiet-hours">
        <label className="field__label">
          {t('notifprefs.quiet.digest')}
          <select
            className="quiet-hours__time"
            value={state.digest ?? data?.digestMinutes ?? 0}
            onChange={(e) => setter('digest')(Number(e.target.value))}
          >
            <option value={0}>{t('notifprefs.quiet.digestOff')}</option>
            <option value={60}>{t('notifprefs.quiet.digestHourly')}</option>
            <option value={240}>{t('notifprefs.quiet.digest4h')}</option>
            <option value={720}>{t('notifprefs.quiet.digest12h')}</option>
          </select>
        </label>
        <span className="account__hint">{t('notifprefs.quiet.digestHint')}</span>
      </div>
      <SnoozeRow
        snoozedUntil={snoozed ? data?.snoozedUntil : null}
        busy={snooze.isPending}
        onSnooze={(until) => snooze.mutate(until)}
      />
    </Card>
  );
}

/** Quiet-hours switch with its from/to times and save button. */
function QuietHoursWindowFields(props: {
  enabled: boolean;
  start: string;
  end: string;
  saving: boolean;
  onEnabledChange: (enabled: boolean) => void;
  onStartChange: (start: string) => void;
  onEndChange: (end: string) => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="quiet-hours">
      <label className="notifprefs__label">
        <input
          type="checkbox"
          checked={props.enabled}
          onChange={(e) => props.onEnabledChange(e.target.checked)}
        />
        <span>{t('notifprefs.quiet.title')}</span>
      </label>
      <label className="field__label">
        {t('notifprefs.quiet.from')}
        <span className="field__required" aria-hidden="true">*</span>
        <input
          type="time"
          className="quiet-hours__time"
          value={props.start}
          onChange={(e) => props.onStartChange(e.target.value)}
          required
        />
      </label>
      <label className="field__label">
        {t('notifprefs.quiet.to')}
        <span className="field__required" aria-hidden="true">*</span>
        <input
          type="time"
          className="quiet-hours__time"
          value={props.end}
          onChange={(e) => props.onEndChange(e.target.value)}
          required
        />
      </label>
      <Button size="sm" loading={props.saving} onClick={props.onSave}>
        {t('notifprefs.quiet.save')}
      </Button>
    </div>
  );
}

const tomorrowSeven = (): string => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(7, 0, 0, 0);
  return d.toISOString();
};

/** Snooze choices: an hour, until tomorrow morning, or off while one runs. */
function SnoozeRow({ snoozedUntil, busy, onSnooze }: {
  snoozedUntil: string | null | undefined;
  busy: boolean;
  onSnooze: (until: string | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="quiet-hours">
      <span className="field__label">{t('notifprefs.quiet.snooze')}</span>
      {snoozedUntil ? (
        <>
          <span>{t('notifprefs.quiet.snoozedUntil')} <DateText value={snoozedUntil} withTime /></span>
          <Button size="sm" variant="ghost" loading={busy} onClick={() => onSnooze(null)}>
            {t('notifprefs.quiet.snoozeOff')}
          </Button>
        </>
      ) : (
        <>
          <Button size="sm" variant="secondary" loading={busy}
            onClick={() => onSnooze(new Date(Date.now() + 3_600_000).toISOString())}>
            {t('notifprefs.quiet.snooze1h')}
          </Button>
          <Button size="sm" variant="secondary" loading={busy} onClick={() => onSnooze(tomorrowSeven())}>
            {t('notifprefs.quiet.snoozeTomorrow')}
          </Button>
        </>
      )}
    </div>
  );
}
