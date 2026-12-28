import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { DateText } from '../../shared/DateText';
import { Button, Card, PasswordInput, useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';
import { tokenStore } from '../../shared/auth/token-store';
import { TwoFactorCard } from './TwoFactorCard';

interface SessionRow {
  id: string;
  startedAt: string;
  lastActiveAt: string;
  current: boolean;
}

/** Password change and signed-in devices. Changing the password signs out every other device. */
interface PasswordChangeView { current: string; next: string; confirm: string }
const INITIAL_PASSWORD_CHANGE: PasswordChangeView = { current: '', next: '', confirm: '' };

export function SecurityCard() {
  const { t } = useTranslation();
  const { state, setter, patch } = useViewModelState(INITIAL_PASSWORD_CHANGE);
  const { current, next, confirm } = state;
  const {
    sessions, singleSession, setSingleSession, changePassword, endOne, endOthers,
  } = useSecurityCard(state, () => patch(INITIAL_PASSWORD_CHANGE));

  const mismatch = confirm.length > 0 && confirm !== next;
  const canChange = current.length > 0 && next.length >= 8 && confirm === next;

  const onChange = (e: FormEvent) => {
    e.preventDefault();
    if (canChange) changePassword.mutate();
  };

  return (
    <Card>
      <h3 className="card__title">{t('account.security')}</h3>
      <p className="account__hint">{t('account.securityHint')}</p>
      <PasswordChangeForm
        view={state}
        mismatch={mismatch}
        canChange={canChange}
        busy={changePassword.isPending}
        onField={(field, value) => setter(field)(value)}
        onSubmit={onChange}
      />

      <SingleSessionToggle
        enabled={singleSession.data?.enabled ?? false}
        disabled={singleSession.isLoading || setSingleSession.isPending}
        onChange={(enabled) => setSingleSession.mutate(enabled)}
      />

      <SessionList
        sessions={sessions.data?.items ?? []}
        endingOne={endOne.isPending}
        endingOthers={endOthers.isPending}
        onEndOne={(id) => endOne.mutate(id)}
        onEndOthers={() => endOthers.mutate()}
      />
      <TwoFactorCard />
    </Card>
  );
}

/** Sessions, single-session preference and the password change, as mutations. */
function useSecurityCard(view: PasswordChangeView, clearPassword: () => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { current, next } = view;

  const sessions = useQuery({
    queryKey: ['sessions'],
    queryFn: () => queries.sessions(),
  });
  const singleSession = useQuery({
    queryKey: ['single-session'],
    queryFn: () => queries.singleSession(),
  });
  const setSingleSession = useMutation({
    mutationFn: (enabled: boolean) => queries.setSingleSession(enabled),
    onSuccess: async () => {
      toast('success', t('settings.saved'));
      await queryClient.invalidateQueries({ queryKey: ['single-session'] });
      await refreshSessions();
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const refreshSessions = () => queryClient.invalidateQueries({ queryKey: ['sessions'] });

  const changePassword = useMutation({
    mutationFn: () => queries.changePassword(current, next),
    onSuccess: async (r) => {
      tokenStore.set(r.accessToken);
      clearPassword();
      toast('success', t('account.passwordChanged'));
      await refreshSessions();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const endOne = useMutation({
    mutationFn: (id: string) => queries.endSession(id),
    onSuccess: async () => { toast('success', t('settings.saved')); await refreshSessions(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const endOthers = useMutation({
    mutationFn: () => queries.endOtherSessions(),
    onSuccess: async () => { toast('success', t('settings.saved')); await refreshSessions(); },
    onError: (e) => toast('error', apiError(e)),
  });
  return { sessions, singleSession, setSingleSession, changePassword, endOne, endOthers };
}

/** Current, new and confirm; the mismatch word sits under confirm. */
function PasswordChangeForm({ view, mismatch, canChange, busy, onField, onSubmit }: {
  view: PasswordChangeView;
  mismatch: boolean;
  canChange: boolean;
  busy: boolean;
  onField: (field: keyof PasswordChangeView, value: string) => void;
  onSubmit: (e: FormEvent) => void;
}) {
  const { t } = useTranslation();
  return (
    <form className="account__form" onSubmit={onSubmit}>
      <PasswordInput label={t('account.currentPassword')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="current-password" value={view.current} onChange={(e) => onField('current', e.target.value)} required />
      <PasswordInput label={t('account.newPassword')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" value={view.next} onChange={(e) => onField('next', e.target.value)} minLength={8} maxLength={128} required hint={t('account.passwordHint')} />
      <PasswordInput label={t('account.confirmPassword')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" value={view.confirm} onChange={(e) => onField('confirm', e.target.value)} maxLength={128} required error={mismatch ? t('account.passwordMismatch') : undefined} />
      <div><Button type="submit" disabled={!canChange} loading={busy}>{t('account.changePassword')}</Button></div>
    </form>
  );
}

/** One signed-in device at a time, when the account asks for it. */
function SingleSessionToggle({ enabled, disabled, onChange }: {
  enabled: boolean;
  disabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <label className="account__pref">
      <span>
        {t('account.singleSession')}
        <span className="account__hint account__hint--block">{t('account.singleSessionHint')}</span>
      </span>
      <input
        type="checkbox"
        checked={enabled}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}

/** Signed-in devices, this one first-class, the rest endable one by one or together. */
function SessionList({ sessions, endingOne, endingOthers, onEndOne, onEndOthers }: {
  sessions: SessionRow[];
  endingOne: boolean;
  endingOthers: boolean;
  onEndOne: (id: string) => void;
  onEndOthers: () => void;
}) {
  const { t } = useTranslation();
  const others = sessions.filter((s) => !s.current);
  return (
    <>
      <div className="field__label">{t('account.sessions')}</div>
      <span className="account__hint">{t('account.sessionsHint')}</span>
      <div className="account__access">
        {sessions.map((s) => (
          <div key={s.id} className="account__pref">
            <span>
              {s.current ? t('account.thisDevice') : t('account.otherDevice')}
              <span className="account__hint account__hint--block">{t('account.startedAt')}: <DateText value={s.startedAt} withTime /> · {t('account.lastActive')}: <DateText value={s.lastActiveAt} withTime /></span>
            </span>
            {!s.current && <Button variant="secondary" size="sm" loading={endingOne} onClick={() => onEndOne(s.id)}>{t('account.endSession')}</Button>}
          </div>
        ))}
        {others.length === 0 && <span className="account__hint">{t('account.noOtherSessions')}</span>}
        {others.length > 0 && (
          <div><Button variant="ghost" size="sm" loading={endingOthers} onClick={onEndOthers}>{t('account.endOthers')}</Button></div>
        )}
      </div>
    </>
  );
}
