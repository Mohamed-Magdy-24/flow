import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { Button, Card, Input } from '../../design-system/components';
import { applyLanguage } from '../../i18n';
import { ApiError } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import './LoginPage.css';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { profile, signIn, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [confirm, setConfirm] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (profile) return <Navigate to="/" replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'register') {
        if (password.length < 8) { setError(t('register.weak')); return; }
        if (password !== confirm) { setError(t('register.mismatch')); return; }
        await register(fullName.trim(), email.trim(), password);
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
          <Input label={t('auth.password')} type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} required error={mode === 'register' && confirm ? undefined : (error ?? undefined)} />
          {mode === 'register' && <Input label={t('register.confirm')} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required error={error ?? undefined} />}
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
