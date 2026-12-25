import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, PasswordInput, Select, SkeletonRows, Table, useToast, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import type { EtaProfile, EtaTaxCode } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import './EtaPages.css';

const TAX_CODES = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'] as const;

interface FormState {
  rin: string;
  name: string;
  activityCode: string;
  branchId: string;
  serialPrefix: string;
  governate: string;
  regionCity: string;
  street: string;
  buildingNumber: string;
  postalCode: string;
  floor: string;
  room: string;
  landmark: string;
  additionalInformation: string;
  environment: 'preproduction' | 'production';
  clientId: string;
  clientSecret: string;
  verificationUrlTemplate: string;
}

const EMPTY: FormState = {
  rin: '',
  name: '',
  activityCode: '',
  branchId: '0',
  serialPrefix: '',
  governate: '',
  regionCity: '',
  street: '',
  buildingNumber: '',
  postalCode: '',
  floor: '',
  room: '',
  landmark: '',
  additionalInformation: '',
  environment: 'preproduction',
  clientId: '',
  clientSecret: '',
  verificationUrlTemplate: '',
};

const fromProfile = (p: EtaProfile | undefined): FormState => {
  if (!p?.configured) return EMPTY;
  return {
    rin: p.rin ?? '',
    name: p.name ?? '',
    activityCode: p.activityCode ?? '',
    branchId: p.branchId ?? '0',
    serialPrefix: p.serialPrefix ?? '',
    governate: p.address?.governate ?? '',
    regionCity: p.address?.regionCity ?? '',
    street: p.address?.street ?? '',
    buildingNumber: p.address?.buildingNumber ?? '',
    postalCode: p.address?.postalCode ?? '',
    floor: p.address?.floor ?? '',
    room: p.address?.room ?? '',
    landmark: p.address?.landmark ?? '',
    additionalInformation: p.address?.additionalInformation ?? '',
    environment: p.environment ?? 'preproduction',
    clientId: p.clientId ?? '',
    // The stored secret is never returned, so this box always starts empty and empty means "keep it".
    clientSecret: '',
    verificationUrlTemplate: p.verificationUrlTemplate ?? '',
  };
};

const blank = (value: string): string | null => (value.trim().length === 0 ? null : value.trim());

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
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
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
    if (profile.data) setForm(fromProfile(profile.data));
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
          serialPrefix: blank(form.serialPrefix),
          address: {
            country: 'EG',
            governate: form.governate.trim(),
            regionCity: form.regionCity.trim(),
            street: form.street.trim(),
            buildingNumber: form.buildingNumber.trim(),
            postalCode: blank(form.postalCode),
            floor: blank(form.floor),
            room: blank(form.room),
            landmark: blank(form.landmark),
            additionalInformation: blank(form.additionalInformation),
          },
          environment: form.environment,
          clientId: blank(form.clientId),
          ...(form.clientSecret.trim().length > 0 ? { clientSecret: form.clientSecret } : {}),
          verificationUrlTemplate: blank(form.verificationUrlTemplate),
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
  const columns: Column<EtaTaxCode>[] = [
    { key: 'code', header: t('eta.code'), render: (r) => <span dir="ltr">{r.code}{r.subtype ? ` / ${r.subtype}` : ''}</span> },
    { key: 'name', header: t('eta.name'), render: (r) => (i18n.language === 'ar' ? r.nameAr : r.nameEn) },
    { key: 'rate', header: t('eta.rate'), render: (r) => <span dir="ltr">{Number(r.rate).toFixed(2)}%</span> },
    { key: 'active', header: t('common.status'), render: (r) => <Badge tone={r.active ? 'success' : 'neutral'}>{r.active ? t('common.active') : t('common.inactive')}</Badge> },
    {
      key: 'remove',
      header: '',
      render: (r) => (
        <Button size="sm" variant="ghost" onClick={() => removeCode.mutate(r)}>
          {t('common.delete')}
        </Button>
      ),
    },
  ];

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

      <Card title={t('eta.identityTitle')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="eta__grid"
        >
          <Input label={t('eta.rin')} hint={t('eta.rinHint')} value={form.rin} onChange={(e) => setForm({ ...form, rin: e.target.value })} inputMode="numeric" maxLength={9} required error={errors.rin} dir="ltr" />
          <Input label={t('eta.registeredName')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={200} required error={errors.name} />
          <Input label={t('eta.activityCode')} hint={t('eta.activityCodeHint')} value={form.activityCode} onChange={(e) => setForm({ ...form, activityCode: e.target.value })} inputMode="numeric" maxLength={4} required error={errors.activityCode} dir="ltr" />
          <Input label={t('eta.branchId')} hint={t('eta.branchIdHint')} value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} maxLength={10} required error={errors.branchId} dir="ltr" />
          <Input label={t('eta.serialPrefix')} hint={t('eta.serialPrefixHint')} value={form.serialPrefix} onChange={(e) => setForm({ ...form, serialPrefix: e.target.value })} maxLength={10} dir="ltr" />
          <Input label={t('eta.governate')} value={form.governate} onChange={(e) => setForm({ ...form, governate: e.target.value })} maxLength={100} required error={errors['address.governate']} />
          <Input label={t('eta.regionCity')} value={form.regionCity} onChange={(e) => setForm({ ...form, regionCity: e.target.value })} maxLength={100} required error={errors['address.regionCity']} />
          <Input label={t('eta.street')} value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} maxLength={200} required error={errors['address.street']} />
          <Input label={t('eta.buildingNumber')} value={form.buildingNumber} onChange={(e) => setForm({ ...form, buildingNumber: e.target.value })} maxLength={50} required error={errors['address.buildingNumber']} />
          <Input label={t('eta.postalCode')} value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} maxLength={20} dir="ltr" />
          <Input label={t('eta.landmark')} value={form.landmark} onChange={(e) => setForm({ ...form, landmark: e.target.value })} maxLength={200} />
          <Select label={t('eta.environment')} hint={t('eta.environmentHint')} value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value as FormState['environment'] })}>
            <option value="preproduction">{t('eta.preproduction')}</option>
            <option value="production">{t('eta.production')}</option>
          </Select>
          <Input label={t('eta.clientId')} hint={t('eta.clientIdHint')} value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} maxLength={200} dir="ltr" />
          <PasswordInput
            label={t('eta.clientSecret')}
            hint={profile.data?.hasClientSecret ? t('eta.clientSecretStored') : t('eta.clientSecretHint')}
            value={form.clientSecret}
            onChange={(e) => setForm({ ...form, clientSecret: e.target.value })}
            maxLength={4000}
            showLabel={t('common.showPassword')}
            hideLabel={t('common.hidePassword')}
            autoComplete="new-password"
          />
          <Input label={t('eta.verificationUrl')} hint={t('eta.verificationUrlHint')} value={form.verificationUrlTemplate} onChange={(e) => setForm({ ...form, verificationUrlTemplate: e.target.value })} maxLength={500} dir="ltr" />
        </form>
        <div className="eta__actions">
          <Button loading={save.isPending} onClick={() => save.mutate()}>
            {t('common.save')}
          </Button>
          {profile.data?.hasClientSecret && <Badge tone="success">{t('eta.secretStored')}</Badge>}
        </div>
      </Card>

      <Card title={t('eta.ratesTitle')}>
        <p className="eta__hint">{t('eta.ratesHint')}</p>
        {taxCodes.data && taxCodes.data.length > 0 ? (
          <Table columns={columns} rows={taxCodes.data} rowKey={(r) => `${r.code}:${r.subtype}`} />
        ) : (
          <EmptyState title={t('eta.noRates')} body={t('eta.noRatesBody')} />
        )}
        <form
          className="eta__grid eta__grid--code"
          onSubmit={(e) => {
            e.preventDefault();
            saveCode.mutate();
          }}
        >
          <Select label={t('eta.code')} value={code.code} onChange={(e) => setCode({ ...code, code: e.target.value })}>
            {TAX_CODES.map((c) => (
              <option key={c} value={c}>
                {c} · {t(`eta.tax.${c}`, { defaultValue: c })}
              </option>
            ))}
          </Select>
          <Input label={t('eta.subtype')} hint={t('eta.subtypeHint')} value={code.subtype} onChange={(e) => setCode({ ...code, subtype: e.target.value })} maxLength={10} dir="ltr" />
          <Input label={t('eta.nameEn')} value={code.nameEn} onChange={(e) => setCode({ ...code, nameEn: e.target.value })} maxLength={120} required />
          <Input label={t('eta.nameAr')} value={code.nameAr} onChange={(e) => setCode({ ...code, nameAr: e.target.value })} maxLength={120} required />
          <Input label={t('eta.rate')} hint={t('eta.rateHint')} value={code.rate} onChange={(e) => setCode({ ...code, rate: e.target.value })} inputMode="decimal" dir="ltr" required />
          <div className="eta__actions">
            <Button type="submit" loading={saveCode.isPending}>
              {t('eta.addRate')}
            </Button>
          </div>
        </form>
        {codeError && <p className="eta__error">{codeError}</p>}
      </Card>
    </>
  );
}
