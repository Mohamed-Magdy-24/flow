import { useTranslation } from 'react-i18next';
import { usePinCard } from './usePinCard';
import { PinChangeForm, PinSetForm, PinStatusLine } from './PinViews';

/**
 * The sign-in PIN in the account screen. It is the second step of signing in, not a replacement for
 * the password: the person sets six digits here and types them after the password.
 */
export function PinCard() {
  const { t } = useTranslation();
  const state = usePinCard();
  return (
    <div className="account__twofactor">
      <div className="field__label">{t('account.pin')}</div>
      <span className="account__hint account__hint--block">{t('account.pinHint')}</span>
      <PinStatusLine state={state} />
      <PinSetForm state={state} />
      <PinChangeForm state={state} />
    </div>
  );
}
