import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { Button, Card, FlowMark, Input, PasswordInput, Select } from '../../design-system/components';
import { applyLanguage } from '../../i18n';
import { ApiError, api } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import './LoginPage.css';

interface RegistrationOptions {
  departments: { id: string; siteId: string; siteCode: string; nameEn: string; nameAr: string }[];
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  roles: { code: string; nameEn: string; nameAr: string }[];
  takenSiteIds: string[];
  takenDepartmentIds: string[];
  administratorNeedsCode: boolean;
}

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { profile, signIn, verifyTwoFactor, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [confirm, setConfirm] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [roleCode, setRoleCode] = useState('standard_user');
  const [departmentId, setDepartmentId] = useState('');
  const [siteId, setSiteId] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [options, setOptions] = useState<RegistrationOptions | null>(null);
  // Set when the password was right and the account still owes a second-factor code.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');

  useEffect(() => {
    if (mode !== 'register' || options) return;
    api<RegistrationOptions>('/auth/registration-options', { anonymous: true })
      .then((o) => {
        setOptions(o);
        // A brand-new installation has no Administrator yet, and the person holding the setup code is that
        // Administrator. Choose it for them and say why, instead of leaving them to register as a standard
        // user and then find every settings page closed.
        if (o.administratorNeedsCode) setRoleCode('administrator');
      })
      .catch(() => setOptions(null));
  }, [mode, options]);

  if (profile) return <Navigate to="/" replace />;

  const needsDepartment = roleCode === 'standard_user' || roleCode === 'dept_manager';
  const freeDepartments = (options?.departments ?? []).filter((d) => roleCode !== 'dept_manager' || !options!.takenDepartmentIds.includes(d.id));
  const freeSites = (options?.sites ?? []).filter((s) => !options!.takenSiteIds.includes(s.id));
  const roleName = (r: { nameEn: string; nameAr: string }) => (i18n.language === 'ar' ? r.nameAr : r.nameEn);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'register') {
        if (password.length < 8) { setError(t('register.weak')); return; }
        if (password !== confirm) { setError(t('register.mismatch')); return; }
        if (needsDepartment && !departmentId) { setError(t('register.departmentRequired')); return; }
        if (roleCode === 'factory_manager' && !siteId) { setError(t('register.factoryPlaceholder')); return; }
        if (jobTitle.trim().length < 2) { setError(t('register.positionRequired')); return; }
        await register(fullName.trim(), email.trim(), password, departmentId, jobTitle.trim(), i18n.language === 'ar' ? 'ar' : 'en', {
          roleCode,
          siteId: roleCode === 'factory_manager' ? siteId : undefined,
          activationCode: roleCode === 'administrator' ? activationCode.trim() : undefined,
        });
      } else if (challenge) {
        await verifyTwoFactor(challenge, code.trim(), rememberMe);
      } else {
        const pending = await signIn(email.trim(), password, rememberMe);
        if (pending) {
          setChallenge(pending);
          setPassword('');
        }
      }
    } catch (err) {
      if (mode === 'register') {
        if (err instanceof ApiError && err.status === 409) { setError(t('register.roleTaken')); return; }
        if (err instanceof ApiError && err.status === 403) { setError(t('register.codeWrong')); return; }
        setError(t('errors.unknown'));
        return;
      }
      setError(
        err instanceof ApiError && err.code === 'locked'
          ? t('auth.locked')
          : challenge
            ? t('auth.twoFactorInvalid')
            : t('auth.invalid'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <Card className="login__card">
        <div className="login__brand">
          <FlowMark size={56} className="login__logo" />
          <span className="login__wordmark">{t('app.name')}</span>
        </div>
        <h1 className="login__title">{challenge ? t('auth.twoFactorTitle') : mode === 'register' ? t('register.title') : t('auth.title')}</h1>
        <p className="login__tagline">{challenge ? t('auth.twoFactorHint') : mode === 'register' ? t('register.note') : t('app.tagline')}</p>
        <form onSubmit={onSubmit} className="login__form">
          {challenge && (
            <Input
              label={t('auth.twoFactorCode')}
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              maxLength={32}
              error={error ?? undefined}
            />
          )}
          {!challenge && mode === 'register' && <Input label={t('account.fullName')} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} maxLength={120} />}
          {!challenge && <Input label={t('auth.email')} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} />}
          {!challenge && <PasswordInput label={t('auth.password')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required error={mode === 'register' && confirm ? undefined : (error ?? undefined)} />}
          {!challenge && mode === 'login' && (
            <label className="login__remember">
              <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
              <span>{t('auth.rememberMe')}</span>
            </label>
          )}
          {mode === 'register' && <PasswordInput label={t('register.confirm')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required error={error ?? undefined} />}
          {mode === 'register' && (
            <Select label={t('register.role')} value={roleCode} onChange={(e) => { setRoleCode(e.target.value); setDepartmentId(''); setSiteId(''); }}>
              {(options?.roles ?? [{ code: 'standard_user', nameEn: 'Standard User', nameAr: 'مستخدم' }]).map((r) => (
                <option key={r.code} value={r.code}>
                  {roleName(r)}
                </option>
              ))}
            </Select>
          )}
          {mode === 'register' && options?.administratorNeedsCode && (
            <p className="login__note">{t('register.firstAdminNote')}</p>
          )}
          {mode === 'register' && needsDepartment && (
            <Select label={t('register.department')} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
              <option value="" disabled>
                {t('register.departmentPlaceholder')}
              </option>
              {freeDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.siteCode} · {i18n.language === 'ar' ? d.nameAr : d.nameEn}
                </option>
              ))}
            </Select>
          )}
          {mode === 'register' && roleCode === 'factory_manager' && (
            <Select label={t('register.factory')} value={siteId} onChange={(e) => setSiteId(e.target.value)} required>
              <option value="" disabled>
                {t('register.factoryPlaceholder')}
              </option>
              {freeSites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {i18n.language === 'ar' ? s.nameAr : s.nameEn}
                </option>
              ))}
            </Select>
          )}
          {mode === 'register' && roleCode === 'administrator' && (
            <Input label={t('register.activationCode')} hint={t('register.activationCodeHint')} autoComplete="off" value={activationCode} onChange={(e) => setActivationCode(e.target.value)} required maxLength={20} />
          )}
          {mode === 'register' && <Input label={t('register.position')} autoComplete="organization-title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required minLength={2} maxLength={80} />}
          <Button type="submit" fullWidth loading={busy}>{challenge ? t('auth.twoFactorSubmit') : mode === 'register' ? t('register.submit') : t('auth.submit')}</Button>
        </form>
        {challenge ? (
          <Button variant="ghost" size="sm" onClick={() => { setChallenge(null); setCode(''); setError(null); }}>
            {t('auth.twoFactorBack')}
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null); }}>
            {mode === 'login' ? t('register.new') : t('register.have')}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => applyLanguage(i18n.language === 'ar' ? 'en' : 'ar')}>
          {i18n.language === 'ar' ? 'English' : 'العربية'}
        </Button>
      </Card>
    </div>
  );
}
