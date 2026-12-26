import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Input, Select, Textarea } from '../../../design-system/components';
import type { IntegrationDetail, IntegrationShare } from '../../../shared/api/types';
import { SourcesCard, PushRuleCard } from '.././NavLinkCards';

export function IntegrationMappingCard({
  detailData, personalLink, ar, mapping, setMapping, mappingTypes, users, sites, mappingActions,
}: PayloadDto) {
  const { t } = useTranslation();
  return (
    <Card title={t('integrations.mappings')}>
      <p className="integrations__hint">{t('integrations.mappingsHint')}</p>
      <form className="integrations__grid integrations__grid--three" onSubmit={(e) => { e.preventDefault(); mappingActions.addMapping.mutate(); }}>
        <Select label={t('integrations.mappingBecomes')} value={personalLink ? 'create_document' : mapping.targetKind} onChange={(e) => setMapping({ ...mapping, targetKind: e.target.value as 'create_document' | 'change_status' })}>
          <option value="create_document">{t('integrations.eventKind.create_document')}</option>{!personalLink && <option value="change_status">{t('integrations.eventKind.change_status')}</option>}
        </Select>
        {personalLink || mapping.targetKind === 'create_document' ? (
          <>
            <Select label={t('integrations.documentType')} value={mapping.typeCode} onChange={(e) => setMapping({ ...mapping, typeCode: e.target.value })} required>
              <option value="">—</option>{mappingTypes.map((tp: PayloadDto) => <option key={tp.code} value={tp.code}>{ar ? tp.nameAr : tp.nameEn}</option>)}
            </Select>
            {!personalLink && <>
              <Select label={t('integrations.factory')} value={mapping.siteId} onChange={(e) => setMapping({ ...mapping, siteId: e.target.value })} required>
                <option value="">—</option>{sites.map((s: PayloadDto) => <option key={s.id} value={s.id}>{ar ? s.nameAr : s.nameEn}</option>)}
              </Select>
              <Select label={t('integrations.createdFor')} value={mapping.userId} onChange={(e) => setMapping({ ...mapping, userId: e.target.value })} required>
                <option value="">—</option>{users.map((u: PayloadDto) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
              </Select>
            </>}
          </>
        ) : <Input label={t('integrations.statusCode')} value={mapping.statusCode} onChange={(e) => setMapping({ ...mapping, statusCode: e.target.value })} maxLength={30} required />}
        <Input label={t('integrations.idempotencyField')} hint={t('integrations.idempotencyHint')} value={mapping.idempotencyField} onChange={(e) => setMapping({ ...mapping, idempotencyField: e.target.value })} maxLength={60} dir="ltr" />
        <Input label={t('integrations.requiredFields')} hint={t('integrations.requiredHint')} value={mapping.required} onChange={(e) => setMapping({ ...mapping, required: e.target.value })} dir="ltr" />
        <Textarea label={t('integrations.fieldMap')} hint={t('integrations.fieldMapHint')} value={mapping.fieldMap} onChange={(e) => setMapping({ ...mapping, fieldMap: e.target.value })} rows={3} dir="ltr" />
        <Button type="submit" loading={mappingActions.addMapping.isPending}>{t('common.add')}</Button>
      </form>
      {mappingTypes.length === 0 && <p className="integrations__hint">{t('integrations.noTypesYet')}</p>}
      {detailData.mappings.filter((m: PayloadDto) => m.targetKind !== 'push_document').length === 0 ? <p className="integrations__hint">{t('integrations.noMappings')}</p> : (
        <ul className="integrations__endpoints">{detailData.mappings.filter((m: PayloadDto) => m.targetKind !== 'push_document').map((m: PayloadDto) => (
          <li key={m.id}><Badge tone="neutral">{t(`integrations.eventKind.${m.targetKind}`, { defaultValue: m.targetKind })}</Badge>
            <span dir="ltr">{m.targetKind === 'create_document' ? `${m.typeCode ?? ''} ${ar ? '←' : '→'} ${m.siteId ?? ''}` : m.statusCode ?? ''}</span>
            <span className="integrations__code">{t('integrations.keyedOn', { field: m.idempotencyField })}</span>
            <Button size="sm" variant="danger" loading={mappingActions.removeMapping.isPending} onClick={() => mappingActions.removeMapping.mutate(m.id)}>{t('common.delete')}</Button>
          </li>
        ))}</ul>
      )}
      <SourcesCard integration={detailData} />
      {!personalLink && <PushRuleCard integration={detailData} lang={ar ? 'ar' : 'en'} />}
    </Card>
  );
}

export function IntegrationShareCard({ detailData, boundLink, personalLink, ar, profile, users, sites, shareForm, setShareForm, shareActions }: PayloadDto) {
  const { t } = useTranslation();
  if (boundLink) return null;
  return (
    <Card title={t('integrations.sharing')}>
      <p className="integrations__hint">{t('integrations.sharingHint')}</p>
      <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); shareActions.share.mutate(); }}>
        <Select label={t('integrations.shareWith')} value={shareForm.subjectKind} onChange={(e) => setShareForm({ ...shareForm, subjectKind: e.target.value as 'user' | 'role' | 'site' })}>
          <option value="user">{t('integrations.subjectKind.user')}</option><option value="role">{t('integrations.subjectKind.role')}</option><option value="site">{t('integrations.subjectKind.site')}</option>
        </Select>
        {shareForm.subjectKind === 'user' && <Select label={t('integrations.person')} value={shareForm.userId} onChange={(e) => setShareForm({ ...shareForm, userId: e.target.value })} required>
          <option value="">—</option>{users.filter((u: PayloadDto) => u.id !== profile?.id).map((u: PayloadDto) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
        </Select>}
        {shareForm.subjectKind === 'role' && <Select label={t('integrations.role')} value={shareForm.role} onChange={(e) => setShareForm({ ...shareForm, role: e.target.value })} required>
          <option value="">—</option>{(profile?.catalog?.roles ?? []).map((r: string) => <option key={r} value={r}>{t(`roles.${r}`, { defaultValue: r })}</option>)}
        </Select>}
        {shareForm.subjectKind === 'site' && <Select label={t('integrations.factory')} value={shareForm.siteId} onChange={(e) => setShareForm({ ...shareForm, siteId: e.target.value })} required>
          <option value="">—</option>{sites.map((s: PayloadDto) => <option key={s.id} value={s.id}>{ar ? s.nameAr : s.nameEn}</option>)}
        </Select>}
        <Button type="submit" loading={shareActions.share.isPending}>{t('integrations.share')}</Button>
      </form>
      {detailData.shares.filter((s: IntegrationShare) => s.revokedAt === null).length === 0 ? <p className="integrations__hint">{t('integrations.noShares')}</p> : (
        <ul className="integrations__endpoints">{detailData.shares.filter((s: IntegrationShare) => s.revokedAt === null).map((s: IntegrationShare) => (
          <li key={s.id}><Badge tone="neutral">{t(`integrations.subjectKind.${s.subjectKind}`)}</Badge>
            <span>{s.subjectKind === 'user' ? s.userName : s.subjectKind === 'role' ? t(`roles.${s.role}`, { defaultValue: s.role }) : (ar ? s.siteNameAr : s.siteNameEn)}</span>
            <Button size="sm" variant="danger" loading={shareActions.revokeShare.isPending} onClick={() => shareActions.revokeShare.mutate(s.id)}>{t('integrations.stopSharing')}</Button>
          </li>
        ))}</ul>
      )}
    </Card>
  );
}

export function IntegrationStopCard({ confirmRevoke, setConfirmRevoke, revoke }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <Card title={t('integrations.stop')}>
      <p className="integrations__hint">{t('integrations.stopHint')}</p>
      <Button variant="danger" onClick={() => setConfirmRevoke(true)}>{t('integrations.stop')}</Button>
    </Card>
  );
}
