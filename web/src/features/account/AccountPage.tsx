import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '../../layout/PageHeader';
import { applyLanguage, type Language } from '../../i18n';
import { api, uploadFile } from '../../shared/api/client';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { useToast } from '../../design-system/components';
import { ThemePicker } from '../settings/ThemePicker';
import { SignatureCard } from './SignatureCard';
import { AccountProfile, AccountSide } from './AccountParts';
import './AccountPage.css';

interface AccountProfileView { fullName: string; jobTitle: string; phone: string }

export function AccountPage() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const apiError = useApiError();
  const toast = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const { state, setter } = useViewModelState<AccountProfileView>(() => ({
    fullName: profile?.fullName ?? '', jobTitle: profile?.jobTitle ?? '', phone: profile?.phone ?? '',
  }));
  const { fullName, jobTitle, phone } = state;
  const setFullName = setter('fullName'); const setJobTitle = setter('jobTitle'); const setPhone = setter('phone');

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['me'] });
    await queryClient.invalidateQueries({ queryKey: ['avatar'] });
    await queryClient.invalidateQueries({ queryKey: ['directory'] });
  };
  const save = useMutation({
    mutationFn: () => api('/me', { method: 'PATCH', body: {
      fullName: fullName.trim(), jobTitle: jobTitle.trim() || null, phone: phone.trim() || null,
    } }),
    onSuccess: async () => { toast('success', t('settings.saved')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const upload = useMutation({
    mutationFn: (file: File) => uploadFile('/me/avatar', file),
    onSuccess: async () => { toast('success', t('account.photoSaved')); await refresh(); },
    onError: () => toast('error', t('account.photoTooBig')),
  });
  const remove = useMutation({
    mutationFn: () => api('/me/avatar', { method: 'DELETE' }),
    onSuccess: async () => { toast('success', t('account.photoRemoved')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const setLanguage = (lang: Language) => {
    applyLanguage(lang);
    void api('/me', { method: 'PATCH', body: { locale: lang } }).then(() => queryClient.invalidateQueries({ queryKey: ['me'] }));
  };
  if (!profile) return null;
  const valid = fullName.trim().length >= 2;
  const dirty = fullName.trim() !== profile.fullName
    || (jobTitle.trim() || '') !== (profile.jobTitle ?? '')
    || (phone.trim() || '') !== (profile.phone ?? '');

  return (
    <>
      <PageHeader title={t('account.title')} subtitle={t('account.subtitle')} />
      <div className="account">
        <div className="account__main">
          <AccountProfile
            profile={profile} fullName={fullName} setFullName={setFullName}
            jobTitle={jobTitle} setJobTitle={setJobTitle} phone={phone} setPhone={setPhone}
            valid={valid} dirty={dirty} pending={save.isPending}
            uploading={upload.isPending} removing={remove.isPending} fileRef={fileRef}
            onSave={(event: React.FormEvent) => { event.preventDefault(); if (valid) save.mutate(); }}
            onUpload={(event: React.ChangeEvent<HTMLInputElement>) => {
              const file = event.target.files?.[0]; if (file) upload.mutate(file); event.target.value = '';
            }}
            onRemove={() => remove.mutate()}
          />
          <ThemePicker />
          <SignatureCard />
        </div>
        <AccountSide profile={profile} language={i18n.language} onLanguage={setLanguage} />
      </div>
    </>
  );
}
