import { useEffect, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useViewModelState } from '../../shared/hooks/useViewModelState';

interface RegistrationOptions {
  departments: { id: string; siteId: string; siteCode: string; nameEn: string; nameAr: string }[];
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  roles: { code: string; nameEn: string; nameAr: string }[];
  takenSiteIds: string[];
  takenDepartmentIds: string[];
  administratorNeedsCode: boolean;
}
interface OidcStatus { enabled: boolean; label: string | null }
interface LoginViewState {
  mode: 'login' | 'register'; fullName: string; confirm: string; jobTitle: string;
  email: string; password: string; error: string | null; rememberMe: boolean; busy: boolean;
  roleCode: string; departmentId: string; siteId: string; activationCode: string;
  options: RegistrationOptions | null; challenge: string | null; code: string;
  oidc: OidcStatus | null;
}
const INITIAL_LOGIN: LoginViewState = {
  mode: 'login', fullName: '', confirm: '', jobTitle: '', email: '', password: '',
  error: null, rememberMe: true, busy: false, roleCode: 'standard_user', departmentId: '',
  siteId: '', activationCode: '', options: null, challenge: null, code: '', oidc: null,
};

/** Login/register/two-factor state and submit flow; LoginPage only renders this model. */
export function useLoginPage() {
  const { t, i18n } = useTranslation();
  const { profile, signIn, verifyTwoFactor, register } = useAuth();
  const { state, setter } = useViewModelState(INITIAL_LOGIN);
  const { mode, fullName, confirm, jobTitle, email, password, error, rememberMe, busy,
    roleCode, departmentId, siteId, activationCode, options, challenge, code, oidc } = state;
  const setMode = setter('mode'); const setFullName = setter('fullName'); const setConfirm = setter('confirm');
  const setJobTitle = setter('jobTitle'); const setEmail = setter('email'); const setPassword = setter('password');
  const setError = setter('error'); const setRememberMe = setter('rememberMe'); const setBusy = setter('busy');
  const setRoleCode = setter('roleCode'); const setDepartmentId = setter('departmentId'); const setSiteId = setter('siteId');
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
  useEffect(() => { if (mode !== 'register' || options) return; queries.registrationOptions() .then((o) => { setOptions(o); if (o.administratorNeedsCode) setRoleCode('administrator'); }) .catch(() => setOptions(null)); }, [mode, options, setOptions, setRoleCode]); const needsDepartment = roleCode === 'standard_user' || roleCode === 'dept_manager'; const freeDepartments = (options?.departments ?? []).filter((d) => roleCode !== 'dept_manager' || !options!.takenDepartmentIds.includes(d.id)); const freeSites = (options?.sites ?? []).filter((s) => !options!.takenSiteIds.includes(s.id)); const roleName = (r: { nameEn: string; nameAr: string }) => (i18n.language === 'ar' ? r.nameAr : r.nameEn); const onSubmit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setError(null); try { if (mode === 'register') { if (password.length < 8) { setError(t('register.weak')); return; } if (password !== confirm) { setError(t('register.mismatch')); return; } if (needsDepartment && !departmentId) { setError(t('register.departmentRequired')); return; } if (roleCode === 'factory_manager' && !siteId) { setError(t('register.factoryPlaceholder')); return; } if (jobTitle.trim().length < 2) { setError(t('register.positionRequired')); return; } await register(fullName.trim(), email.trim(), password, departmentId, jobTitle.trim(), i18n.language === 'ar' ? 'ar' : 'en', { roleCode, siteId: roleCode === 'factory_manager' ? siteId : undefined, activationCode: roleCode === 'administrator' ? activationCode.trim() : undefined, }); } else if (challenge) { await verifyTwoFactor(challenge, code.trim(), rememberMe); } else { const pending = await signIn(email.trim(), password, rememberMe); if (pending) { setChallenge(pending); setPassword(''); } } } catch (err) { if (mode === 'register') { if (err instanceof ApiError && err.status === 409) { setError(t('register.roleTaken')); return; } if (err instanceof ApiError && err.status === 403) { setError(t('register.codeWrong')); return; } setError(t('errors.unknown')); return; } setError( err instanceof ApiError && err.code === 'locked' ? t('auth.locked') : challenge ? t('auth.twoFactorInvalid') : t('auth.invalid'), ); } finally { setBusy(false); } };
  return {
    t, i18n, profile, mode, fullName, confirm, jobTitle, email, password, error, rememberMe, busy,
    roleCode, departmentId, siteId, activationCode, options, challenge, code,
    setMode, setFullName, setConfirm, setJobTitle, setEmail, setPassword, setError, setRememberMe,
    setRoleCode, setDepartmentId, setSiteId, setActivationCode, setChallenge, setCode,
    needsDepartment, freeDepartments, freeSites, roleName, onSubmit, oidc, onSso,
  };
}
