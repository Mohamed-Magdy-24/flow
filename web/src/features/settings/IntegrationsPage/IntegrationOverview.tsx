import type { PayloadDto } from '../../../shared/payload';
import { IntegrationHealthBadge } from './IntegrationHealthBadge';
import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, Input, SingleNameInput, Select } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import type { Integration, Profile } from '../../../shared/api/types';
import { IntegrationConnectionCards } from './IntegrationConnectionCards';
import { IntegrationMappingCard, IntegrationShareCard, IntegrationStopCard } from './IntegrationCards';

export function IntegrationOverview({
  mine,
  shared,
  others,
  name,
  ar,
  canConnect,
  isAdmin,
  profile,
  form,
  setForm,
  create,
  createFields,
  sites,
  selectedId,
  setSelectedId,
}: {
  mine: Integration[];
  shared: Integration[];
  others: Integration[];
  name: (c: { nameEn: string; nameAr: string }) => string;
  ar: boolean;
  canConnect: boolean;
  isAdmin: boolean;
  profile: Profile | null;
  form: { code: string; nameEn: string; nameAr: string; siteId: string };
  setForm: (next: typeof form) => void;
  create: PayloadDto;
  /** The refusal's reasons, under the field each one belongs to. */
  createFields: {[key: string]: string};
  sites: PayloadDto[];
  selectedId: string | null;
  setSelectedId: (id: string) => void;
}) {
  const { t } = useTranslation();
  const healthBadge = (h: Integration['health']) => <IntegrationHealthBadge health={h} />;
  return (
    <>
      <PageHeader title={t('integrations.connectionsTitle')} subtitle={t('integrations.connectionsSubtitle')} />
      {canConnect && profile?.integrations?.sealingAvailable === false && <Card title={t('integrations.noSealTitle')}><p className="integrations__hint">{t('integrations.noSealBody')}</p></Card>}
      {canConnect && (
        <Card title={t('integrations.connectOwn')}>
          <p className="integrations__hint">{t('integrations.connectOwnHint')}</p>
          <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
            <Input label={t('common.code')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={24} required error={createFields.code} />
            <SingleNameInput label={t('common.name')} value={form} onChange={(next) => setForm({ ...form, ...next })} maxLength={120} required error={createFields.nameEn ?? createFields.nameAr} />
            <Select label={t('integrations.factory')} value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })} required={!isAdmin} optional={isAdmin} error={createFields.siteId}>
              {isAdmin && <option value="">{t('integrations.companyConnection')}</option>}
              {sites.map((s) => <option key={s.id} value={s.id}>{ar ? s.nameAr : s.nameEn}</option>)}
            </Select>
            <Button type="submit" loading={create.isPending}>{t('integrations.connect')}</Button>
          </form>
          {!isAdmin && sites.length === 0 && <p className="integrations__hint">{t('integrations.noFactoriesYet')}</p>}
        </Card>
      )}
      {mine.length === 0 && !canConnect && <Card><EmptyState title={t('integrations.noConnectionTitle')} body={t('integrations.noConnectionHint')} /></Card>}
      {mine.length > 0 && <IntegrationMineList mine={mine} name={name} ar={ar} selectedId={selectedId} setSelectedId={setSelectedId} healthBadge={healthBadge} />}
      {shared.length > 0 && <IntegrationSharedList shared={shared} name={name} ar={ar} healthBadge={healthBadge} />}
      {others.length > 0 && <IntegrationOthersList others={others} name={name} ar={ar} healthBadge={healthBadge} />}
    </>
  );
}

function IntegrationMineList({ mine, name, ar, selectedId, setSelectedId, healthBadge }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <Card title={t('integrations.mine')}>
      <ul className="integrations__list">
        {mine.map((i: Integration) => (
          <li key={i.id}>
            <button type="button" className={`integrations__item${i.id === selectedId ? ' is-active' : ''}`} onClick={() => setSelectedId(i.id)}>
              <span>{name(i)}</span><span className="integrations__code">· <bdi>{i.code}</bdi></span>
              {i.siteId && <span className="integrations__code">· {ar ? i.siteNameAr ?? i.siteNameEn : i.siteNameEn ?? i.siteNameAr}</span>}
              {healthBadge(i.health)}
              <span className="integrations__counts">{t('integrations.counts', { endpoints: t('integrations.endpoints', { count: i.outboundEndpoints }), tokens: t('integrations.tokens', { count: i.tokens }), mappings: t('integrations.mappings', { count: i.mappings }) })}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function IntegrationSharedList({ shared, name, healthBadge }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <Card title={t('integrations.sharedWithMe')}>
      <p className="integrations__hint">{t('integrations.sharedWithMeHint')}</p>
      <ul className="integrations__list">{shared.map((i: Integration) => (
        <li key={i.id} className="integrations__shared"><span>{name(i)}</span><span className="integrations__code">· <bdi>{i.code}</bdi></span>{healthBadge(i.health)}
          <span className="integrations__counts">{t('integrations.sharedBy', { name: i.sharedWithMe?.sharedBy.name ?? i.owner.name ?? '' })}</span>
        </li>
      ))}</ul>
    </Card>
  );
}

function IntegrationOthersList({ others, name, ar, healthBadge }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <Card title={t('integrations.everyConnection')}>
      <p className="integrations__hint">{t('integrations.everyConnectionHint')}</p>
      <ul className="integrations__endpoints">{others.map((i: Integration) => (
        <li key={i.id}><bdi>{i.code}</bdi><span>{name(i)}</span>{i.siteId && <span className="integrations__code">{ar ? i.siteNameAr ?? i.siteNameEn : i.siteNameEn ?? i.siteNameAr}</span>}
          <span className="integrations__code">{t('integrations.ownerIs', { name: i.owner.name ?? '' })}</span>{healthBadge(i.health)}
        </li>
      ))}</ul>
    </Card>
  );
}

export function IntegrationDetailCards(props: PayloadDto) {
  return (
    <>
      <IntegrationConnectionCards detailData={props.detailData} personalLink={props.personalLink} isAdmin={props.isAdmin} profile={props.profile}
        endpoint={props.endpoint} setEndpoint={props.setEndpoint} issuedToken={props.issuedToken}
        testResult={props.testResult} cycles={props.cycles} connectionActions={props.connectionActions} />
      <IntegrationMappingCard detailData={props.detailData} personalLink={props.personalLink} ar={props.ar}
        mapping={props.mapping} setMapping={props.setMapping} mappingTypes={props.mappingTypes}
        users={props.users} sites={props.sites} mappingActions={props.mappingActions} />
      <IntegrationShareCard detailData={props.detailData} boundLink={props.boundLink} personalLink={props.personalLink}
        ar={props.ar} profile={props.profile} users={props.users} sites={props.sites}
        shareForm={props.shareForm} setShareForm={props.setShareForm} shareActions={props.shareActions} />
      <IntegrationStopCard confirmRevoke={props.confirmRevoke} setConfirmRevoke={props.setConfirmRevoke} revoke={props.connectionActions.revoke} />
    </>
  );
}
