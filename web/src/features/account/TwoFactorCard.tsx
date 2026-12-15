import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, PasswordInput, useToast } from '../../design-system/components';
import { ApiError, api } from '../../shared/api/client';
import { useApiError } from '../../shared/hooks/useApiError';
import { DateText } from '../../shared/DateText';

interface TotpStatus {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
  enrollmentPending: boolean;
}

interface Enrollment {
  secret: string;
  otpauthUri: string;
  qrModules: string[];
  expiresInSeconds: number;
}

/** The QR code, drawn from the module rows the server sends. Dark on light in both themes: a scanner needs the contrast. */
function QrCode({ modules, label }: { modules: string[]; label: string }) {
  const quiet = 2;
  const size = modules.length + quiet * 2;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={192} height={192} role="img" aria-label={label} style={{ direction: 'ltr' }}>
      <rect width={size} height={size} fill="#ffffff" />
      {modules.map((row, y) =>
        [...row].map((cell, x) =>
          cell === '1' ? <rect key={`${x}-${y}`} x={x + quiet} y={y + quiet} width={1} height={1} fill="#000000" /> : null,
        ),
      )}
    </svg>
  );
}

/**
 * Two-step verification for this account: enroll an authenticator app, keep the recovery codes,
 * replace them, or turn it off. Every step asks for the password again on the server.
 */
export function TwoFactorCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<'idle' | 'enroll' | 'confirm' | 'codes' | 'disable' | 'regenerate'>('idle');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const status = useQuery({
    queryKey: ['totp-status'],
    queryFn: () => api<TotpStatus>('/me/totp'),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['totp-status'] });

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.fields?.password === 'wrong') return toast('error', t('account.twoFactorPasswordWrong'));
    if (e instanceof ApiError && e.fields?.code === 'wrong') return toast('error', t('account.twoFactorCodeWrong'));
    if (e instanceof ApiError && e.fields?.code === 'enrollment_expired') {
      setStep('idle');
      setEnrollment(null);
      return toast('error', t('account.twoFactorEnrollmentExpired'));
    }
    return toast('error', apiError(e));
  };

  const reset = () => {
    setStep('idle');
    setPassword('');
    setCode('');
    setEnrollment(null);
  };

  const begin = useMutation({
    mutationFn: () => api<Enrollment>('/me/totp/enroll', { method: 'POST', body: { password } }),
    onSuccess: (r) => {
      setEnrollment(r);
      setPassword('');
      setStep('confirm');
    },
    onError: fail,
  });
  const confirm = useMutation({
    mutationFn: () => api<{ recoveryCodes: string[] }>('/me/totp/confirm', { method: 'POST', body: { code: code.trim() } }),
    onSuccess: async (r) => {
      setRecoveryCodes(r.recoveryCodes);
      setEnrollment(null);
      setCode('');
      setStep('codes');
      toast('success', t('account.twoFactorEnabled'));
      await refresh();
    },
    onError: fail,
  });
  const disable = useMutation({
    mutationFn: () => api('/me/totp/disable', { method: 'POST', withCookies: true, body: { password, code: code.trim() } }),
    onSuccess: async () => {
      reset();
      toast('success', t('account.twoFactorDisabled'));
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: fail,
  });
  const regenerate = useMutation({
    mutationFn: () =>
      api<{ recoveryCodes: string[] }>('/me/totp/recovery-codes', { method: 'POST', body: { password, code: code.trim() } }),
    onSuccess: async (r) => {
      setRecoveryCodes(r.recoveryCodes);
      setPassword('');
      setCode('');
      setStep('codes');
      await refresh();
    },
    onError: fail,
  });

  const passwordAndCode = (submit: () => void, hint: string, label: string, busy: boolean) => (
    <form
      className="account__form"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        submit();
      }}
    >
      <span className="account__hint">{hint}</span>
      <PasswordInput label={t('account.currentPassword')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <Input label={t('account.twoFactorCode')} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required maxLength={32} />
      <div className="account__actions">
        <Button type="submit" disabled={!password || code.trim().length < 6} loading={busy}>{label}</Button>
        <Button variant="ghost" onClick={reset}>{t('account.twoFactorCancel')}</Button>
      </div>
    </form>
  );

  return (
    <div className="account__twofactor">
      <div className="field__label">{t('account.twoFactor')}</div>
      <span className="account__hint account__hint--block">{t('account.twoFactorHint')}</span>
      {status.data && step === 'idle' && (
        <>
          <span className="account__hint account__hint--block">
            {status.data.enabled && status.data.enabledAt ? (
              <>
                {t('account.twoFactorOn', { count: status.data.recoveryCodesLeft })}{' '}
                <DateText value={status.data.enabledAt} />
              </>
            ) : (
              t('account.twoFactorOff')
            )}
          </span>
          <div className="account__actions">
            {!status.data.enabled && <Button variant="secondary" size="sm" onClick={() => setStep('enroll')}>{t('account.twoFactorEnable')}</Button>}
            {status.data.enabled && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setStep('regenerate')}>{t('account.twoFactorRegenerate')}</Button>
                <Button variant="ghost" size="sm" onClick={() => setStep('disable')}>{t('account.twoFactorDisable')}</Button>
              </>
            )}
          </div>
        </>
      )}

      {step === 'enroll' && (
        <form
          className="account__form"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            begin.mutate();
          }}
        >
          <span className="account__hint">{t('account.twoFactorPasswordHint')}</span>
          <PasswordInput label={t('account.currentPassword')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
          <div className="account__actions">
            <Button type="submit" disabled={!password} loading={begin.isPending}>{t('account.twoFactorEnable')}</Button>
            <Button variant="ghost" onClick={reset}>{t('account.twoFactorCancel')}</Button>
          </div>
        </form>
      )}

      {step === 'confirm' && enrollment && (
        <form
          className="account__form"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            confirm.mutate();
          }}
        >
          <span className="account__hint">{t('account.twoFactorScan')}</span>
          <QrCode modules={enrollment.qrModules} label={t('account.twoFactor')} />
          <span className="account__hint account__hint--block">
            {t('account.twoFactorSecret')} <code dir="ltr">{enrollment.secret}</code>
          </span>
          <Input label={t('account.twoFactorCode')} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required maxLength={32} autoFocus />
          <div className="account__actions">
            <Button type="submit" disabled={code.trim().length < 6} loading={confirm.isPending}>{t('account.twoFactorConfirm')}</Button>
            <Button variant="ghost" onClick={reset}>{t('account.twoFactorCancel')}</Button>
          </div>
        </form>
      )}

      {step === 'codes' && (
        <div className="account__form">
          <div className="field__label">{t('account.twoFactorRecoveryTitle')}</div>
          <span className="account__hint">{t('account.twoFactorRecoveryNote')}</span>
          <ul className="account__recovery" dir="ltr">
            {recoveryCodes.map((c) => (
              <li key={c}><code>{c}</code></li>
            ))}
          </ul>
          <div className="account__actions">
            <Button onClick={() => { setRecoveryCodes([]); reset(); }}>{t('account.twoFactorRecoveryDone')}</Button>
          </div>
        </div>
      )}

      {step === 'disable' && passwordAndCode(() => disable.mutate(), t('account.twoFactorDisableHint'), t('account.twoFactorDisable'), disable.isPending)}
      {step === 'regenerate' &&
        passwordAndCode(() => regenerate.mutate(), t('account.twoFactorRegenerateHint'), t('account.twoFactorRegenerate'), regenerate.isPending)}
    </div>
  );
}
