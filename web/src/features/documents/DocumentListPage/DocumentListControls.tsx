import { useTranslation } from 'react-i18next';
import { Button, Dialog, Input, Select } from '../../../design-system/components';
import { DateField } from '../../../shared/DateField';
import type { DocumentType, Profile, SavedFilter } from '../../../shared/api/types';
import { PersonSelect } from '../PersonSelect';
import { STATUSES } from './DocumentStatuses';
type ShareKind = 'user' | 'role' | 'site';
type Props = {
  scope: 'mine' | 'visible'; params: URLSearchParams; types: DocumentType[]; typeName: (type: DocumentType) => string;
  savedFilters: SavedFilter[]; managedSaved?: SavedFilter; profile: Profile | null; hasFilters: boolean;
  saveOpen: boolean; filterName: string; renameOpen: boolean; renameName: string; shareOpen: boolean; shareKind: ShareKind; shareTarget: string;
  savePending: boolean; updatePending: boolean; deletePending: boolean; sharePending: boolean; unsharePending: boolean;
  update: (key: string, value: string) => void; debouncedUpdate: (key: string, value: string) => void;
  onChooseSaved: (id: string) => void; onSaveOpen: () => void; onRenameOpen: () => void; onShareOpen: () => void;
  onSaveClose: () => void; onRenameClose: () => void; onShareClose: () => void;
  onFilterNameChange: (value: string) => void; onRenameNameChange: (value: string) => void;
  onSave: () => void; onUpdateFilters: () => void; onRename: () => void; onDelete: () => void; onShare: () => void; onUnshare: (id: string) => void;
  onShareKindChange: (kind: ShareKind) => void; onShareTargetChange: (value: string) => void; onClear: () => void;
};

function DocumentFilterForm(props: Props) {
  const { t, i18n } = useTranslation();
  const { params, types, savedFilters, managedSaved, profile } = props;
  return <form className="docfilters" onSubmit={(event) => event.preventDefault()}>
    <div className="docfilters__search"><Input label={t('common.search')} defaultValue={params.get('q') ?? ''} placeholder={t('documents.searchPlaceholder')} maxLength={100} onChange={(event) => props.debouncedUpdate('q', event.target.value.trim())} /></div>
    <Select label={t('common.type')} value={params.get('type') ?? ''} onChange={(event) => props.update('type', event.target.value)}>
      <option value="">{t('common.all')} · {t('common.type')}</option>{types.map((type) => <option key={type.code} value={type.code}>{props.typeName(type)}</option>)}
    </Select>
    <Select label={t('documents.sortLabel')} value={params.get('sort') ?? ''} onChange={(event) => props.update('sort', event.target.value)}>
      <option value="">{t('documents.sortUpdated')}</option><option value="waiting">{t('documents.sortWaiting')}</option>
    </Select>
    <Select label={t('documents.savedFilters')} value={managedSaved?.id ?? ''} onChange={(event) => props.onChooseSaved(event.target.value)}>
      <option value="">{t('documents.savedFiltersPlaceholder')}</option>{savedFilters.map((filter) => <option key={filter.id} value={filter.id}>{filter.mine ? filter.name : `${filter.name} · ${t('documents.sharedBy', { name: filter.ownerName })}`}</option>)}
    </Select>
    <div className="docfilters__actions">
      <Button variant="secondary" type="button" onClick={props.onSaveOpen}>{t('documents.saveFilter')}</Button>
      {managedSaved?.mine && <>
        <Button variant="ghost" type="button" onClick={props.onRenameOpen}>{t('documents.renameFilter')}</Button>
        <Button variant="ghost" type="button" loading={props.updatePending} onClick={props.onUpdateFilters}>{t('documents.editFilter')}</Button>
        <Button variant="ghost" type="button" onClick={props.onShareOpen}>{t('documents.shareFilter')}</Button>
        <Button variant="ghost" type="button" loading={props.deletePending} onClick={props.onDelete}>{t('common.delete')}</Button>
      </>}
      {props.hasFilters && <Button variant="ghost" type="button" onClick={props.onClear}>{t('documents.clearFilters')}</Button>}
    </div>
    <div>
      <Select label={t('common.status')} value={params.get('status') ?? ''} onChange={(event) => props.update('status', event.target.value)}>
        <option value="">{t('common.all')} · {t('common.status')}</option>{STATUSES.map((status) => <option key={status} value={status}>{t(`status.${status}`)}</option>)}
      </Select>
      {/* His 25.2: the chosen status says what it means, readable on a phone where hover does not exist. */}
      {params.get('status') && <div className="field__hint" role="status">{t(`status.meaning.${params.get('status')}`)}</div>}
    </div>
    {/* His 24.3: one box for the day, month and year, in the reader's own format, not three parts. */}
    <DateField label={t('documents.createdFrom')} value={params.get('createdFrom') ?? ''} onChange={(iso) => props.update('createdFrom', iso)} />
    <DateField label={t('documents.createdTo')} value={params.get('createdTo') ?? ''} onChange={(iso) => props.update('createdTo', iso)} />
    <Input label={t('documents.amountMin')} inputMode="decimal" placeholder={t('documents.amountMin')} defaultValue={params.get('amountMin') ?? ''} key={`amountMin-${params.get('amountMin') ?? ''}`} onBlur={(event) => props.update('amountMin', event.target.value.trim())} />
    <Input label={t('documents.amountMax')} inputMode="decimal" placeholder={t('documents.amountMax')} defaultValue={params.get('amountMax') ?? ''} key={`amountMax-${params.get('amountMax') ?? ''}`} onBlur={(event) => props.update('amountMax', event.target.value.trim())} />
    <Input label={t('documents.currency')} placeholder={t('documents.currency')} maxLength={3} defaultValue={params.get('currency') ?? ''} key={`currency-${params.get('currency') ?? ''}`} onBlur={(event) => props.update('currency', event.target.value.trim().toUpperCase())} />
    <PersonSelect label={t('documents.creator')} value={params.get('creatorId') ?? ''} includeSelf emptyLabel={`${t('documents.anyPerson')} · ${t('documents.creator')}`} onChange={(id) => props.update('creatorId', id)} />
    <PersonSelect label={t('documents.handler')} value={params.get('handlerId') ?? ''} includeSelf emptyLabel={`${t('documents.anyPerson')} · ${t('documents.handler')}`} onChange={(id) => props.update('handlerId', id)} />
    <Select label={t('documents.factory')} value={params.get('siteId') ?? ''} onChange={(event) => props.update('siteId', event.target.value)}>
      <option value="">{t('documents.allFactories')}</option>{(profile?.sites ?? []).map((site) => <option key={site.id} value={site.id}>{i18n.language === 'ar' ? site.nameAr : site.nameEn}</option>)}
    </Select>
  </form>;
}

function SavedFilterDialogs(props: Props) {
  const { t, i18n } = useTranslation();
  const { profile, managedSaved } = props;
  return <>
    {props.saveOpen && <Dialog title={t('documents.saveFilterTitle')} onClose={props.onSaveClose} actions={<>
      <Button variant="ghost" onClick={props.onSaveClose}>{t('common.cancel')}</Button>
      <Button disabled={!props.filterName.trim()} loading={props.savePending} onClick={props.onSave}>{t('documents.saveFilter')}</Button>
    </>}><Input label={t('documents.filterName')} value={props.filterName} onChange={(event) => props.onFilterNameChange(event.target.value)} maxLength={60} /></Dialog>}
    {props.renameOpen && managedSaved && <Dialog title={t('documents.renameFilter')} onClose={props.onRenameClose} actions={<>
      <Button variant="ghost" onClick={props.onRenameClose}>{t('common.cancel')}</Button>
      <Button disabled={!props.renameName.trim()} loading={props.updatePending} onClick={props.onRename}>{t('common.save')}</Button>
    </>}><Input label={t('documents.filterName')} value={props.renameName} onChange={(event) => props.onRenameNameChange(event.target.value)} maxLength={60} /></Dialog>}
    {props.shareOpen && managedSaved?.mine && <Dialog title={t('documents.shareFilterTitle')} onClose={props.onShareClose} actions={<>
      <Button variant="ghost" onClick={props.onShareClose}>{t('common.close')}</Button>
      <Button disabled={!props.shareTarget} loading={props.sharePending} onClick={props.onShare}>{t('documents.shareFilter')}</Button>
    </>}>
      <p>{t('documents.shareHint')}</p>
      <Select label={t('documents.shareFilter')} value={props.shareKind} onChange={(event) => props.onShareKindChange(event.target.value as ShareKind)}>
        <option value="user">{t('documents.shareWithPerson')}</option><option value="role">{t('documents.shareWithRole')}</option><option value="site">{t('documents.shareWithFactory')}</option>
      </Select>
      {props.shareKind === 'user' && <PersonSelect label={t('documents.shareWithPerson')} value={props.shareTarget} onChange={props.onShareTargetChange} />}
      {props.shareKind === 'role' && <Select label={t('documents.shareWithRole')} value={props.shareTarget} onChange={(event) => props.onShareTargetChange(event.target.value)}>
        <option value="">{t('common.choose')}</option>{(profile?.catalog?.roles ?? []).map((role) => <option key={role} value={role}>{t(`roles.${role}`, { defaultValue: role })}</option>)}
      </Select>}
      {props.shareKind === 'site' && <Select label={t('documents.shareWithFactory')} value={props.shareTarget} onChange={(event) => props.onShareTargetChange(event.target.value)}>
        <option value="">{t('common.choose')}</option>{(profile?.sites ?? []).map((site) => <option key={site.id} value={site.id}>{i18n.language === 'ar' ? site.nameAr : site.nameEn}</option>)}
      </Select>}
      {managedSaved.shares.length === 0 ? <p>{t('documents.noShares')}</p> : <ul>{managedSaved.shares.map((share) => <li key={share.id}>
        {share.subjectUserName ?? (share.subjectRole ? t(`roles.${share.subjectRole}`, { defaultValue: share.subjectRole }) : share.subjectSiteCode)}{' '}
        <Button variant="ghost" type="button" loading={props.unsharePending} onClick={() => props.onUnshare(share.id)}>{t('common.delete')}</Button>
      </li>)}</ul>}
    </Dialog>}
  </>;
}

export function DocumentListControls(props: Props) {
  return <><DocumentFilterForm {...props} /><SavedFilterDialogs {...props} /></>;
}
