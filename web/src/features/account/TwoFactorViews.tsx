import type { PayloadDto } from '../../shared/payload';
import { type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, PasswordInput } from '../../design-system/components';
import { DateText } from '../../shared/DateText';
import { QrCode } from './TwoFactorCard';

export function PasswordCodeForm({ state, submit, hint, label, busy }: {
  state: PayloadDto; submit: () => void; hint: string; label: string; busy: boolean;
}) {
  const { t } = state;
  return (
    <form className="account__form" onSubmit={(event: FormEvent) => { event.preventDefault(); submit(); }}>
      <span className="account__hint">{hint}</span>
      <PasswordInput label={t('account.currentPassword')} showLabel={t('common.showPassword')}
        hideLabel={t('common.hidePassword')} autoComplete="current-password"
        value={state.password} onChange={(event) => state.setPassword(event.target.value)} required />
      <Input label={t('account.twoFactorCode')} autoComplete="one-time-code"
        value={state.code} onChange={(event) => state.setCode(event.target.value)} required maxLength={32} />
      <div className="account__actions">
        <Button type="submit" disabled={!state.password || state.code.trim().length < 6} loading={busy}>{label}</Button>
        <Button variant="ghost" onClick={state.reset}>{t('account.twoFactorCancel')}</Button>
      </div>
    </form>
  );
}

export function TwoFactorEnroll({ state }: { state: PayloadDto }) {
  const { t } = useTranslation();
  if (state.step !== 'enroll') return null;
  return (
    <form className="account__form" onSubmit={(event: FormEvent) => { event.preventDefault(); state.begin.mutate(); }}>
      <span className="account__hint">{t('account.twoFactorPasswordHint')}</span>
      <PasswordInput label={t('account.currentPassword')} showLabel={t('common.showPassword')}
        hideLabel={t('common.hidePassword')} autoComplete="current-password"
        value={state.password} onChange={(event) => state.setPassword(event.target.value)} required autoFocus />
      <div className="account__actions">
        <Button type="submit" disabled={!state.password} loading={state.begin.isPending}>{t('account.twoFactorEnable')}</Button>
        <Button variant="ghost" onClick={state.reset}>{t('account.twoFactorCancel')}</Button>
      </div>
    </form>
  );
}

export function TwoFactorConfirm({ state }: { state: PayloadDto }) {
  const { t } = useTranslation();
  if (state.step !== 'confirm' || !state.enrollment) return null;
  return (
    <form className="account__form" onSubmit={(event: FormEvent) => { event.preventDefault(); state.confirm.mutate(); }}>
      <span className="account__hint">{t('account.twoFactorScan')}</span>
      <QrCode modules={state.enrollment.qrModules} label={t('account.twoFactor')} />
      <span className="account__hint account__hint--block">
        {t('account.twoFactorSecret')} <code dir="ltr">{state.enrollment.secret}</code>
      </span>
      <Input label={t('account.twoFactorCode')} autoComplete="one-time-code"
        value={state.code} onChange={(event) => state.setCode(event.target.value)}
        required maxLength={32} autoFocus />
      <div className="account__actions">
        <Button type="submit" disabled={state.code.trim().length < 6} loading={state.confirm.isPending}>{t('account.twoFactorConfirm')}</Button>
        <Button variant="ghost" onClick={state.reset}>{t('account.twoFactorCancel')}</Button>
      </div>
    </form>
  );
}

export function TwoFactorCodes({ state }: { state: PayloadDto }) {
  const { t } = useTranslation();
  if (state.step !== 'codes') return null;
  return (
    <div className="account__form">
      <div className="field__label">{t('account.twoFactorRecoveryTitle')}</div>
      <span className="account__hint">{t('account.twoFactorRecoveryNote')}</span>
      <ul className="account__recovery" dir="ltr">
        {state.recoveryCodes.map((code: string) => <li key={code}><code>{code}</code></li>)}
      </ul>
      <div className="account__actions">
        <Button onClick={() => { state.setRecoveryCodes([]); state.reset(); }}>{t('account.twoFactorRecoveryDone')}</Button>
      </div>
    </div>
  );
}

export function TwoFactorIdle({ state }: { state: PayloadDto }) {
  const { t } = useTranslation();
  const status = state.status.data;
  if (!status || state.step !== 'idle') return null;
  return (
    <>
      <span className="account__hint account__hint--block">
        {status.enabled && status.enabledAt
          ? <>{t('account.twoFactorOn', { count: status.recoveryCodesLeft })}{' '}<DateText value={status.enabledAt} /></>
          : t('account.twoFactorOff')}
      </span>
      <div className="account__actions">
        {!status.enabled && <Button variant="secondary" size="sm" onClick={() => state.setStep('enroll')}>{t('account.twoFactorEnable')}</Button>}
        {status.enabled && (
          <>
            <Button variant="secondary" size="sm" onClick={() => state.setStep('regenerate')}>{t('account.twoFactorRegenerate')}</Button>
            <Button variant="ghost" size="sm" onClick={() => state.setStep('disable')}>{t('account.twoFactorDisable')}</Button>
          </>
        )}
      </div>
    </>
  );
}
