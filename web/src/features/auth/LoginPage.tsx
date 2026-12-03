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
  const { profile, signIn } = useAuth();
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
      await signIn(email.trim(), password);
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'locked' ? t('auth.locked') : t('auth.invalid'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <Card className="login__card">
        <img src="/favicon.svg" alt="" className="login__logo" />
        <h1 className="login__title">{t('auth.title')}</h1>
        <p className="login__tagline">{t('app.tagline')}</p>
        <form onSubmit={onSubmit} className="login__form">
          <Input label={t('auth.email')} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} />
          <Input label={t('auth.password')} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required error={error ?? undefined} />
          <Button type="submit" fullWidth loading={busy}>{t('auth.submit')}</Button>
        </form>
        <Button variant="ghost" size="sm" onClick={() => applyLanguage(i18n.language === 'ar' ? 'en' : 'ar')}>
          {i18n.language === 'ar' ? 'English' : 'العربية'}
        </Button>
      </Card>
    </div>
  );
}
