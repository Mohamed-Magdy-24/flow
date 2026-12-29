import { useTranslation } from 'react-i18next';
import { Card, EmptyState, Select, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { useApiError } from '../../shared/hooks/useApiError';
import './EtaPages.css';
import { EtaIdentityCard, EtaRatesCard } from './EtaSettingsSections';
import { useEtaProfileForm } from './useEtaProfileForm';
import { useEtaTaxCodes } from './useEtaTaxCodes';

/**
 * What the Tax Authority needs to know about this factory, and the rates it charges, entered here
 * and nowhere else. Nothing on this screen has a default: a factory with no registration number
 * cannot issue an invoice, which is the point. The client secret is written once and never shown
 * again, and the reference ETA keeps is built from the paper's own number with the prefix set here.
 */
export function EtaSettingsPage() {
  const { t, i18n } = useTranslation();
  const apiError = useApiError();
  const { can, sites, siteId, setSiteId, form, setForm, errors, profile, save } = useEtaProfileForm();
  const { taxCodes, code, setCode, codeError, saveCode, removeCode } = useEtaTaxCodes(siteId);

  if (!can('etaSettings')) return <EmptyState title={t('settings.noAccess')} />;
  if (profile.isLoading || taxCodes.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (profile.isError) return <EmptyState tone="error" title={apiError(profile.error)} />;

  const site = sites.find((s) => s.id === siteId);
  return (
    <>
      <PageHeader title={t('eta.settingsTitle')} subtitle={t('eta.settingsSubtitle')} />
      <Card>
        <div className="eta__factory">
          <Select label={t('eta.factory')} required value={siteId} onChange={(e) => setSiteId(e.target.value)}>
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
