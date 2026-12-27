import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { DateText } from '../../shared/DateText';
import { Button, Card, PasswordInput, useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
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
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState(INITIAL_PASSWORD_CHANGE);
  const { current, next, confirm } = state;
  const setCurrent = setter('current'); const setNext = setter('next'); const setConfirm = setter('confirm');

  const sessions = useQuery({
    queryKey: ['sessions'],
    queryFn: () => api<{ items: SessionRow[] }>('/me/sessions'),
  });

  const refreshSessions = () => queryClient.invalidateQueries({ queryKey: ['sessions'] });

  const changePassword = useMutation({
    mutationFn: () => api<{ accessToken: string }>('/me/password', { method: 'POST', withCookies: true, body: { currentPassword: current, newPassword: next } }),
    onSuccess: async (r) => {
      tokenStore.set(r.accessToken);
      setCurrent('');
      setNext('');
      setConfirm('');
      toast('success', t('account.passwordChanged'));
      await refreshSessions();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const endOne = useMutation({
    mutationFn: (id: string) => api(`/me/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: async () => { toast('success', t('settings.saved')); await refreshSessions(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const endOthers = useMutation({
    mutationFn: () => api('/me/sessions/revoke-others', { method: 'POST' }),
    onSuccess: async () => { toast('success', t('settings.saved')); await refreshSessions(); },
    onError: (e) => toast('error', apiError(e)),
  });

  const mismatch = confirm.length > 0 && confirm !== next;
  const canChange = current.length > 0 && next.length >= 8 && confirm === next;
  const others = (sessions.data?.items ?? []).filter((s) => !s.current);

  const onChange = (e: FormEvent) => {
    e.preventDefault();
    if (canChange) changePassword.mutate();
  };

  return (
    <Card>
      <h3 className="card__title">{t('account.security')}</h3>
      <p className="account__hint">{t('account.securityHint')}</p>
      <form className="account__form" onSubmit={onChange}>
        <PasswordInput label={t('account.currentPassword')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        <PasswordInput label={t('account.newPassword')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} minLength={8} maxLength={128} required hint={t('account.passwordHint')} />
        <PasswordInput label={t('account.confirmPassword')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={128} required error={mismatch ? t('account.passwordMismatch') : undefined} />
        <div><Button type="submit" disabled={!canChange} loading={changePassword.isPending}>{t('account.changePassword')}</Button></div>
      </form>

      <div className="field__label">{t('account.sessions')}</div>
      <span className="account__hint">{t('account.sessionsHint')}</span>
      <div className="account__access">
        {(sessions.data?.items ?? []).map((s) => (
          <div key={s.id} className="account__pref">
            <span>
              {s.current ? t('account.thisDevice') : t('account.otherDevice')}
              <span className="account__hint account__hint--block">{t('account.startedAt')}: <DateText value={s.startedAt} withTime /> · {t('account.lastActive')}: <DateText value={s.lastActiveAt} withTime /></span>
            </span>
            {!s.current && <Button variant="secondary" size="sm" loading={endOne.isPending} onClick={() => endOne.mutate(s.id)}>{t('account.endSession')}</Button>}
          </div>
        ))}
        {others.length === 0 && <span className="account__hint">{t('account.noOtherSessions')}</span>}
        {others.length > 0 && (
          <div><Button variant="ghost" size="sm" loading={endOthers.isPending} onClick={() => endOthers.mutate()}>{t('account.endOthers')}</Button></div>
        )}
      </div>
      <TwoFactorCard />
    </Card>
  );
}
