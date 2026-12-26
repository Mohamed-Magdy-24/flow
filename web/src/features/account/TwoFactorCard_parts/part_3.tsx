import { useTranslation } from 'react-i18next';
import { useTwoFactorCard } from '../useTwoFactorCard';
import { PasswordCodeForm, TwoFactorCodes, TwoFactorConfirm, TwoFactorEnroll, TwoFactorIdle } from '../TwoFactorViews';

export function TwoFactorCard() {
  const { t } = useTranslation();
  const state = useTwoFactorCard();
  return (
    <div className="account__twofactor">
      <div className="field__label">{t('account.twoFactor')}</div>
      <span className="account__hint account__hint--block">{t('account.twoFactorHint')}</span>
      <TwoFactorIdle state={state} />
      <TwoFactorEnroll state={state} />
      <TwoFactorConfirm state={state} />
      <TwoFactorCodes state={state} />
      {state.step === 'disable' && (
        <PasswordCodeForm state={state} submit={() => state.disable.mutate()}
          hint={t('account.twoFactorDisableHint')} label={t('account.twoFactorDisable')}
          busy={state.disable.isPending} />
      )}
      {state.step === 'regenerate' && (
        <PasswordCodeForm state={state} submit={() => state.regenerate.mutate()}
          hint={t('account.twoFactorRegenerateHint')} label={t('account.twoFactorRegenerate')}
          busy={state.regenerate.isPending} />
      )}
    </div>
  );
}
