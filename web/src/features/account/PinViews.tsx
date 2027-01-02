import { type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, PasswordInput } from '../../design-system/components';
import type { PinCardState } from './usePinCard';

/** Off or on, and the one button that changes it. */
export function PinStatusLine({ state }: { state: PinCardState }) {
  const { t } = useTranslation();
  const { status, step, setStep, reset } = state;
  if (step !== 'idle') return null;
  if (status.isLoading) return <span className="account__hint account__hint--block">{t('common.loading')}</span>;
  const on = status.data?.enabled === true;
  return (
    <>
      <span className="account__hint account__hint--block">{on ? t('account.pinOn') : t('account.pinOff')}</span>
      {on
        ? <div className="account__actions">
            <Button onClick={() => setStep('change')}>{t('account.pinChange')}</Button>
          </div>
        : <div className="account__actions">
            <Button onClick={() => setStep('set')}>{t('account.pinSet')}</Button>
          </div>}
      <Button variant="ghost" onClick={reset}>{t('account.pinCancel')}</Button>
    </>
  );
}

/** Setting it the first time: the password, then the six digits. */
export function PinSetForm({ state }: { state: PinCardState }) {
  const { t } = useTranslation();
  if (state.step !== 'set') return null;
  return (
    <form className="account__form" onSubmit={(event: FormEvent) => { event.preventDefault(); state.save.mutate(); }}>
      <span className="account__hint">{t('account.pinSetHint')}</span>
      <PasswordInput label={t('account.currentPassword')} showLabel={t('common.showPassword')}
        hideLabel={t('common.hidePassword')} autoComplete="current-password"
        value={state.password} onChange={(event) => state.setPassword(event.target.value)} required autoFocus />
      <Input label={t('account.pinNew')} inputMode="numeric" autoComplete="new-password" maxLength={6}
        value={state.pin} onChange={(event) => state.setPin(event.target.value)} required />
      <div className="account__actions">
        <Button type="submit" disabled={!state.password || state.pin.length !== 6} loading={state.save.isPending}>
          {t('account.pinSet')}
        </Button>
        <Button variant="ghost" onClick={state.reset}>{t('account.pinCancel')}</Button>
      </div>
    </form>
  );
}

/** Changing it: the PIN used now, then the new one. */
export function PinChangeForm({ state }: { state: PinCardState }) {
  const { t } = useTranslation();
  if (state.step !== 'change') return null;
  return (
    <form className="account__form" onSubmit={(event: FormEvent) => { event.preventDefault(); state.change.mutate(); }}>
      <span className="account__hint">{t('account.pinChangeHint')}</span>
      <Input label={t('account.pinCurrent')} inputMode="numeric" autoComplete="current-password" maxLength={6}
        value={state.currentPin} onChange={(event) => state.setCurrentPin(event.target.value)} required autoFocus />
      <Input label={t('account.pinNew')} inputMode="numeric" autoComplete="new-password" maxLength={6}
        value={state.pin} onChange={(event) => state.setPin(event.target.value)} required />
      <div className="account__actions">
        <Button type="submit" disabled={state.currentPin.length !== 6 || state.pin.length !== 6} loading={state.change.isPending}>
          {t('account.pinChange')}
        </Button>
        <Button variant="ghost" onClick={state.reset}>{t('account.pinCancel')}</Button>
      </div>
    </form>
  );
}
