import { useEffect, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useFieldErrors } from '../../shared/hooks/useApiError';
import { submitLogin } from './loginSubmit';

/** What the sign-up form may offer: only whether the administrator account still has to be made. */
interface RegistrationOptions {
  administratorAvailable: boolean;
}
interface OidcStatus { enabled: boolean; label: string | null }
interface LoginViewState {
  mode: 'login' | 'register'; fullName: string; confirm: string;
  email: string; password: string; error: string | null; rememberMe: boolean; busy: boolean;
  activationCode: string;
  options: RegistrationOptions | null; challenge: string | null; code: string;
  oidc: OidcStatus | null;
}
const INITIAL_LOGIN: LoginViewState = {
  mode: 'login', fullName: '', confirm: '', email: '', password: '',
  error: null, rememberMe: true, busy: false, activationCode: '', options: null, challenge: null, code: '', oidc: null,
};

/** Login/register/two-factor state and submit flow; LoginPage only renders this model. */
export function useLoginPage() {
  const { t, i18n } = useTranslation();
  const { profile, signIn, verifyTwoFactor, register } = useAuth();
  const { state, setter } = useViewModelState(INITIAL_LOGIN);
  const fieldErrors = useFieldErrors();
  const { mode, fullName, confirm, email, password, error, rememberMe, busy,
    activationCode, options, challenge, code, oidc } = state;
  const setMode = setter('mode'); const setFullName = setter('fullName'); const setConfirm = setter('confirm');
  const setEmail = setter('email'); const setPassword = setter('password');
  const setError = setter('error'); const setRememberMe = setter('rememberMe'); const setBusy = setter('busy');
  const setActivationCode = setter('activationCode'); const setOptions = setter('options');
  const setChallenge = setter('challenge'); const setCode = setter('code');
  const setOidc = setter('oidc');
  // Single sign-on (#58): the button exists only when the operator has
  // enabled a provider; a failed callback lands back here with
  // ?oidc=error, and a two-step account returns with its challenge in
  // the fragment (never sent to a server). Both are consumed once and
  // scrubbed from the address bar.
  useEffect(() => {
    queries.oidcStatus()
      .then((status) => setOidc(status?.enabled === true ? status : null))
      .catch(() => setOidc(null));
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oidcChallenge = fragment.get('oidcChallenge');
    if (oidcChallenge) {
      setChallenge(oidcChallenge);
      window.history.replaceState(null, '', window.location.pathname);
    } else if (new URLSearchParams(window.location.search).get('oidc') === 'error') {
      setError(t('auth.ssoError'));
      window.history.replaceState(null, '', window.location.pathname);
    }
    // Runs once on arrival; t/setters are stable enough for a landing check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onSso = async () => {
    setBusy(true); setError(null);
    try {
      const started = await queries.oidcStart(rememberMe);
      const target = new URL(started.authorizationUrl);
      if (target.protocol !== 'https:' && target.protocol !== 'http:') throw new Error('bad provider URL');
      window.location.assign(target.toString());
    } catch {
      setError(t('auth.ssoError'));
      setBusy(false);
    }
  };
  // The sign-up form asks the server one question: is there still an administrator to create?
  useEffect(() => {
    if (mode !== 'register' || options) return;
    queries.registrationOptions().then(setOptions).catch(() => setOptions(null));
  }, [mode, options, setOptions]);

  const administratorAvailable = options?.administratorAvailable ?? true;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitLogin({
      mode, fullName, email, password, confirm, activationCode, rememberMe, challenge, code,
      locale: i18n.language === 'ar' ? 'ar' : 'en',
      say: (key) => t(key),
      fieldReasons: fieldErrors,
      register, signIn, verifyTwoFactor,
      setError, setChallenge, setPassword, setBusy,
    });
  };
  return {
    t, i18n, profile, mode, fullName, confirm, email, password, error, rememberMe, busy,
    activationCode, options, administratorAvailable, challenge, code,
    setMode, setFullName, setConfirm, setEmail, setPassword, setError, setRememberMe,
    setActivationCode, setChallenge, setCode, onSubmit, oidc, onSso,
  };
}
