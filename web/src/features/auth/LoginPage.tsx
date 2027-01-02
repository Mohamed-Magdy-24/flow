import { Navigate } from 'react-router-dom';
import { Button, Card, FlowMark, Input, PasswordInput } from '../../design-system/components';
import { applyLanguage } from '../../i18n';
import { useLoginPage } from './useLoginPage';
import { LoginRegisterFields } from './LoginRegisterFields';
import './LoginPage.css';

export function LoginPage() {
  const model = useLoginPage();
  const {
    t, i18n, profile, mode, fullName, confirm, email, password, error, rememberMe, busy,
    challenge, pin, setMode, setFullName, setEmail, setPassword, setError, setRememberMe,
    setChallenge, setPin, onSubmit, oidc, onSso,
  } = model;
  if (profile) return <Navigate to="/" replace />;
  return ( <div className="login"> <Card className="login__card"> <div className="login__brand"> <FlowMark size={56} className="login__logo" /> </div> <h1 className="login__title">{challenge ? t('auth.pinTitle') : mode === 'register' ? t('register.title') : t('auth.title')}</h1> <p className="login__tagline">{challenge ? t('auth.pinHint') : mode === 'register' ? t('register.note') : t('app.tagline')}</p> <form onSubmit={onSubmit} className="login__form"> {challenge && (
            <Input
              label={t('auth.pinLabel')}
              autoComplete="current-password"
              inputMode="numeric"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              required
              maxLength={12}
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
          <LoginRegisterFields model={model} />
          <Button type="submit" fullWidth loading={busy}>{challenge ? t('auth.pinSubmit') : mode === 'register' ? t('register.submit') : t('auth.submit')}</Button>
        </form>
        {mode === 'login' && !challenge && (
          <details className="login__forgot">
            <summary>{t('auth.forgotPassword')}</summary>
            <p>{t('auth.forgotPasswordHint')}</p>
          </details>
        )}
        {oidc && !challenge && mode === 'login' && (
          <Button variant="secondary" fullWidth loading={busy} onClick={() => void onSso()}>
            {oidc.label ?? t('auth.ssoSubmit')}
          </Button>
        )}
        {challenge ? (
          <Button variant="ghost" size="sm" onClick={() => { setChallenge(null); setPin(''); setError(null); }}>
            {t('auth.pinBack')}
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
