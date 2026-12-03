import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Moon, Sun } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Avatar, Badge, Button, Card, Input, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { applyLanguage, type Language } from '../../i18n';
import { api, uploadFile } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { useTheme } from '../../shared/theme/ThemeProvider';
import { SecurityCard } from './SecurityCard';
import './AccountPage.css';

export function AccountPage() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const { theme, toggle } = useTheme();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [jobTitle, setJobTitle] = useState(profile?.jobTitle ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['me'] });
    await queryClient.invalidateQueries({ queryKey: ['avatar'] });
    await queryClient.invalidateQueries({ queryKey: ['directory'] });
  };

  const save = useMutation({
    mutationFn: () => api('/me', { method: 'PATCH', body: { fullName: fullName.trim(), jobTitle: jobTitle.trim() || null, phone: phone.trim() || null } }),
    onSuccess: async () => { toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const upload = useMutation({
    mutationFn: (file: File) => uploadFile('/me/avatar', file),
    onSuccess: async () => { toast('success', t('account.photoSaved')); await refresh(); },
    onError: () => toast('error', t('account.photoTooBig')),
  });
  const remove = useMutation({
    mutationFn: () => api('/me/avatar', { method: 'DELETE' }),
    onSuccess: async () => { toast('success', t('account.photoRemoved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const setLanguage = (lang: Language) => {
    applyLanguage(lang);
    void api('/me', { method: 'PATCH', body: { locale: lang } }).then(() => queryClient.invalidateQueries({ queryKey: ['me'] }));
  };

  if (!profile) return null;
  const valid = fullName.trim().length >= 2;
  const dirty = fullName.trim() !== profile.fullName || (jobTitle.trim() || '') !== (profile.jobTitle ?? '') || (phone.trim() || '') !== (profile.phone ?? '');

  return (
    <>
      <PageHeader title={t('account.title')} subtitle={t('account.subtitle')} />
      <div className="account">
        <Card>
          <h3 className="card__title">{t('account.profile')}</h3>
          <div className="account__photo">
            <Avatar name={profile.fullName} userId={profile.id} hasPhoto={profile.hasAvatar} size={72} />
            <div className="account__photoactions">
              <div className="account__photobtns">
                <Button variant="secondary" size="sm" loading={upload.isPending} onClick={() => fileRef.current?.click()}>{t('account.upload')}</Button>
                {profile.hasAvatar && <Button variant="ghost" size="sm" loading={remove.isPending} onClick={() => remove.mutate()}>{t('account.removePhoto')}</Button>}
              </div>
              <span className="account__hint">{t('account.photoHint')}</span>
              <input ref={fileRef} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ''; }} />
            </div>
          </div>
          <form className="account__form" onSubmit={(e) => { e.preventDefault(); if (valid) save.mutate(); }}>
            <div className="account__id">
              <div>
                <div className="field__label">{t('account.flowId')}</div>
                <div className="account__idvalue">{profile.publicId}</div>
              </div>
              <span className="account__hint">{t('account.flowIdHint')}</span>
            </div>
            <Input label={t('account.fullName')} value={fullName} onChange={(e) => setFullName(e.target.value)} minLength={2} maxLength={120} required />
            <Input label={t('account.email')} value={profile.email} readOnly disabled />
            <div className="account__row">
              <Input label={t('account.jobTitle')} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={80} />
              <Input label={t('account.phone')} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} inputMode="tel" />
            </div>
            <div><Button type="submit" disabled={!valid || !dirty} loading={save.isPending}>{t('account.saveProfile')}</Button></div>
          </form>
        </Card>

        <div className="account__side">
          <Card>
            <h3 className="card__title">{t('account.preferences')}</h3>
            <div className="account__pref">
              <span>{t('account.language')}</span>
              <span className="account__seg">
                {(['en', 'ar'] as Language[]).map((l) => (
                  <button key={l} type="button" className="account__segbtn" data-on={i18n.language === l} onClick={() => setLanguage(l)}>{l === 'en' ? 'English' : 'العربية'}</button>
                ))}
              </span>
            </div>
            <div className="account__pref">
              <span>{t('account.theme')}</span>
              <Button variant="secondary" size="sm" onClick={toggle}>
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />} {theme === 'dark' ? t('account.themeLight') : t('account.themeDark')}
              </Button>
            </div>
            <div className="account__pref">
              <span>{t('account.notifications')}<span className="account__hint account__hint--block">{t('account.notificationsHint')}</span></span>
              <Link to="/settings/notifications" className="btn btn--secondary btn--sm">{t('nav.notificationPrefs')}</Link>
            </div>
          </Card>
          <Card>
            <h3 className="card__title">{t('account.myAccess')}</h3>
            <div className="account__access">
              <div className="field__label">{t('account.roles')}</div>
              <div className="account__badges">{profile.roles.length ? profile.roles.map((r) => <Badge key={r} tone="neutral">{t(`roles.${r}`, { defaultValue: r })}</Badge>) : <span className="account__hint">{t('account.noRoles')}</span>}</div>
              <div className="field__label">{t('account.types')}</div>
              <div className="account__badges">{profile.typeCodes.length ? profile.typeCodes.map((c) => <Badge key={c} tone="neutral">{t(`docTypes.${c}`, { defaultValue: c })}</Badge>) : <span className="account__hint">{t('account.noTypes')}</span>}</div>
              <div className="field__label">{t('account.sites')}</div>
              <div className="account__badges">{profile.sites.length ? profile.sites.map((s) => <Badge key={s.id} tone="neutral">{s.code}</Badge>) : <span className="account__hint">{t('account.noSites')}</span>}</div>
              <span className="account__hint">{t('account.accessNote')}</span>
            </div>
          </Card>
          <Card>
            <h3 className="card__title">{t('account.mobile')}</h3>
            <p className="account__hint">{t('account.mobileText')}</p>
          </Card>
          <SecurityCard />
        </div>
      </div>
    </>
  );
}
