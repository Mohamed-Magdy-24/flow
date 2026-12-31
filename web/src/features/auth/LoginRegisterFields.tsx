import { Input, PasswordInput } from '../../design-system/components';
import type { useLoginPage } from './useLoginPage';

type LoginModel = ReturnType<typeof useLoginPage>;

/**
 * The sign-up form, which is the administrator's form and nothing else.
 *
 * Accounts are created by an administrator from inside the software, so the public form carries no
 * role, no department, no location and no position: only the person's name, their company address, a
 * password, and the one-time setup code that makes the first administrator possible.
 */
export function LoginRegisterFields({ model }: { model: LoginModel }) {
  const { t, mode, confirm, error, activationCode, administratorAvailable, setConfirm, setActivationCode } = model;
  if (mode !== 'register') return null;
  return (
    <>
      <PasswordInput label={t('register.confirm')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required error={error ?? undefined} />
      <Input
        label={t('register.activationCode')}
        hint={t('register.activationCodeHint')}
        autoComplete="off"
        value={activationCode}
        onChange={(e) => setActivationCode(e.target.value)}
        required
        maxLength={20}
        disabled={!administratorAvailable}
      />
      <p className="login__note">{administratorAvailable ? t('register.adminDoorNote') : t('register.adminExists')}</p>
    </>
  );
}
