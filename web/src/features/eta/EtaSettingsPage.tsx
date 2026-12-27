import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, EmptyState, Select, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import type { EtaProfile, EtaTaxCode } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import './EtaPages.css';
import { EMPTY_ETA_FORM, blankEta, etaFormFromProfile, type EtaFormState } from './EtaSettingsModel';
import { EtaIdentityCard, EtaRatesCard } from './EtaSettingsSections';

/**
 * What the Tax Authority needs to know about this factory, and the rates it charges, entered here
 * and nowhere else. Nothing on this screen has a default: a factory with no registration number
 * cannot issue an invoice, which is the point. The client secret is written once and never shown
 * again, and the reference ETA keeps is built from the paper's own number with the prefix set here.
 */
export function EtaSettingsPage() {
  const { t, i18n } = useTranslation();
  const { can, profile: me, activeSite } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  // An Administrator is often not assigned to a factory, so the list comes from the factories screen
  // rather than from the account's own memberships.
  const sitesQuery = useQuery({ queryKey: ['sites'], queryFn: () => api<{ items: { id: string; code: string; nameEn: string; nameAr: string }[] }>('/sites') });
  const sites = useMemo(
    () => sitesQuery.data?.items ?? me?.sites ?? [],
    [sitesQuery.data?.items, me?.sites],
  );
  const [siteId, setSiteId] = useState<string>(() => (activeSite !== 'ALL' ? activeSite : ''));
  const [form, setForm] = useState<EtaFormState>(EMPTY_ETA_FORM);
  const [errors, setErrors] = useState<{[key: string]: string}>({});
  const [code, setCode] = useState({ code: 'T1', subtype: 'V009', nameEn: '', nameAr: '', rate: '14', active: true });
  const [codeError, setCodeError] = useState('');

  const profile = useQuery({
    queryKey: ['eta-profile', siteId],
    queryFn: () => api<EtaProfile>(`/eta/profile?siteId=${siteId}`),
    enabled: can('etaSettings') && siteId.length > 0,
  });
  const taxCodes = useQuery({
    queryKey: ['eta-tax-codes', siteId],
    queryFn: () => api<EtaTaxCode[]>(`/eta/tax-codes?siteId=${siteId}`),
    enabled: can('etaInvoice') && siteId.length > 0,
  });

  useEffect(() => {
    if (profile.data) setForm(etaFormFromProfile(profile.data));
  }, [profile.data]);

  // The first factory the account can reach is the one the screen opens on.
  useEffect(() => {
    if (siteId.length === 0 && sites.length > 0) setSiteId(sites[0]?.id ?? '');
  }, [siteId, sites]);

  const save = useMutation({
    mutationFn: () =>
      api(`/eta/profile?siteId=${siteId}`, {
        method: 'PUT',
        body: {
          rin: form.rin.trim(),
          name: form.name.trim(),
          activityCode: form.activityCode.trim(),
          branchId: form.branchId.trim(),
          serialPrefix: blankEta(form.serialPrefix),
          address: {
            country: 'EG',
            governate: form.governate.trim(),
            regionCity: form.regionCity.trim(),
            street: form.street.trim(),
            buildingNumber: form.buildingNumber.trim(),
            postalCode: blankEta(form.postalCode),
            floor: blankEta(form.floor),
            room: blankEta(form.room),
            landmark: blankEta(form.landmark),
            additionalInformation: blankEta(form.additionalInformation),
          },
          environment: form.environment,
          clientId: blankEta(form.clientId),
          ...(form.clientSecret.trim().length > 0 ? { clientSecret: form.clientSecret } : {}),
          verificationUrlTemplate: blankEta(form.verificationUrlTemplate),
        },
      }),
    onSuccess: async () => {
      setErrors({});
      setForm((f) => ({ ...f, clientSecret: '' }));
      toast('success', t('eta.saved'));
      await queryClient.invalidateQueries({ queryKey: ['eta-profile', siteId] });
    },
    onError: (e) => {
      setErrors(fieldErrors(e));
      toast('error', apiError(e));
    },
  });

  const saveCode = useMutation({
    mutationFn: () =>
      api(`/eta/tax-codes?siteId=${siteId}`, {
        method: 'PUT',
        body: {
          code: code.code,
          subtype: code.subtype.trim(),
          nameEn: code.nameEn.trim(),
          nameAr: code.nameAr.trim(),
          rate: Number(code.rate),
          active: code.active,
        },
      }),
    onSuccess: async () => {
      setCodeError('');
      setCode({ code: 'T1', subtype: 'V009', nameEn: '', nameAr: '', rate: '14', active: true });
      toast('success', t('eta.saved'));
      await queryClient.invalidateQueries({ queryKey: ['eta-tax-codes', siteId] });
    },
    onError: (e) => {
      setCodeError(apiError(e));
      toast('error', apiError(e));
    },
  });

  const removeCode = useMutation({
    mutationFn: (row: EtaTaxCode) => api(`/eta/tax-codes/${encodeURIComponent(row.code)}/${encodeURIComponent(row.subtype)}?siteId=${siteId}`, { method: 'DELETE' }),
    onSuccess: async () => {
      toast('success', t('eta.removed'));
      await queryClient.invalidateQueries({ queryKey: ['eta-tax-codes', siteId] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  if (!can('etaSettings')) return <EmptyState title={t('settings.noAccess')} />;
  if (profile.isLoading || taxCodes.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (profile.isError) return <EmptyState tone="error" title={apiError(profile.error)} />;

  const site = sites.find((s) => s.id === siteId);
  return (
    <>
      <PageHeader title={t('eta.settingsTitle')} subtitle={t('eta.settingsSubtitle')} />
      <Card>
        <div className="eta__factory">
          <Select label={t('eta.factory')} value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {i18n.language === 'ar' ? s.nameAr : s.nameEn} ({s.code})
              </option>
            ))}
          </Select>
          <p className="eta__hint">
            {t('eta.serialPattern', { code: site?.code ?? '—' })}
          </p>
        </div>
      </Card>

      <EtaIdentityCard
        t={t}
        form={form}
        setForm={setForm}
        errors={errors}
        savePending={save.isPending}
        hasClientSecret={profile.data?.hasClientSecret ?? false}
        onSave={() => save.mutate()}
      />
      <EtaRatesCard
        t={t}
        i18nLanguage={i18n.language}
        rows={taxCodes.data ?? []}
        code={code}
        setCode={setCode}
        codeError={codeError}
        savePending={saveCode.isPending}
        removePending={removeCode.isPending}
        onSave={() => saveCode.mutate()}
        onRemove={(row) => removeCode.mutate(row)}
      />
    </>
  );
}
