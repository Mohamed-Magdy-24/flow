import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { Button, Card, Input, PasswordInput, Select } from '../../design-system/components';
import { applyLanguage } from '../../i18n';
import { ApiError, api } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import './LoginPage.css';

interface RegistrationDepartment {
  id: string;
  siteCode: string;
  nameEn: string;
  nameAr: string;
}

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { profile, signIn, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [confirm, setConfirm] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [departmentId, setDepartmentId] = useState('');
  const [departments, setDepartments] = useState<RegistrationDepartment[]>([]);

  useEffect(() => {
    if (mode !== 'register' || departments.length > 0) return;
    api<{ departments: RegistrationDepartment[] }>('/auth/registration-options', { anonymous: true })
      .then((r) => setDepartments(r.departments))
      .catch(() => setDepartments([]));
  }, [mode, departments.length]);

  if (profile) return <Navigate to="/" replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'register') {
        if (password.length < 8) { setError(t('register.weak')); return; }
        if (password !== confirm) { setError(t('register.mismatch')); return; }
        if (!departmentId) { setError(t('register.departmentRequired')); return; }
        if (jobTitle.trim().length < 2) { setError(t('register.positionRequired')); return; }
        await register(fullName.trim(), email.trim(), password, departmentId, jobTitle.trim(), i18n.language === 'ar' ? 'ar' : 'en');
      } else {
        await signIn(email.trim(), password);
      }
    } catch (err) {
      if (mode === 'register') {
        setError(err instanceof ApiError && err.status === 409 ? t('register.exists') : t('errors.unknown'));
        return;
      }
      setError(err instanceof ApiError && err.code === 'locked' ? t('auth.locked') : t('auth.invalid'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <Card className="login__card">
        <img src="/favicon.svg" alt="" className="login__logo" />
        <h1 className="login__title">{mode === 'register' ? t('register.title') : t('auth.title')}</h1>
        <p className="login__tagline">{mode === 'register' ? t('register.note') : t('app.tagline')}</p>
        <form onSubmit={onSubmit} className="login__form">
          {mode === 'register' && <Input label={t('account.fullName')} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} maxLength={120} />}
          <Input label={t('auth.email')} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} />
          <PasswordInput label={t('auth.password')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required error={mode === 'register' && confirm ? undefined : (error ?? undefined)} />
          {mode === 'register' && <PasswordInput label={t('register.confirm')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required error={error ?? undefined} />}
          {mode === 'register' && (
            <Select label={t('register.department')} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
              <option value="" disabled>
                {t('register.departmentPlaceholder')}
              </option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.siteCode} · {i18n.language === 'ar' ? d.nameAr : d.nameEn}
                </option>
              ))}
            </Select>
          )}
          {mode === 'register' && <Input label={t('register.position')} autoComplete="organization-title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required minLength={2} maxLength={80} />}
          <Button type="submit" fullWidth loading={busy}>{mode === 'register' ? t('register.submit') : t('auth.submit')}</Button>
        </form>
        <Button variant="ghost" size="sm" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null); }}>
          {mode === 'login' ? t('register.new') : t('register.have')}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => applyLanguage(i18n.language === 'ar' ? 'en' : 'ar')}>
          {i18n.language === 'ar' ? 'English' : 'العربية'}
        </Button>
      </Card>
    </div>
  );
}
