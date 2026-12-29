import type { PayloadDto } from '../../shared/payload';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Button, Card, Input } from '../../design-system/components';
import { SecurityCard } from './SecurityCard';
import { RequestAccessCard } from '../settings/RequestAccessCard';

export function AccountProfile({
  profile, fullName, setFullName, jobTitle, setJobTitle, phone, setPhone,
  valid, dirty, pending, uploading, removing, fileRef, onSave, onUpload, onRemove,
}: PayloadDto) {
  const { t } = useTranslation();
  return (
    <Card>
      <h3 className="card__title">{t('account.profile')}</h3>
      <div className="account__photo">
        <Avatar name={profile.fullName} userId={profile.id} hasPhoto={profile.hasAvatar} size={72} />
        <div className="account__photoactions">
          <div className="account__photobtns">
            <Button variant="secondary" size="sm" loading={uploading} onClick={() => fileRef.current?.click()}>{t('account.upload')}</Button>
            {profile.hasAvatar && <Button variant="ghost" size="sm" loading={removing} onClick={onRemove}>{t('account.removePhoto')}</Button>}
          </div>
          <span className="account__hint">{t('account.photoHint')}</span>
          <input ref={fileRef} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={onUpload} />
        </div>
      </div>
      <form className="account__form" onSubmit={onSave}>
        <div className="account__id">
          <div><div className="field__label">{t('account.flowId')}</div><div className="account__idvalue">{profile.publicId}</div></div>
          <span className="account__hint">{t('account.flowIdHint')}</span>
        </div>
        <Input label={t('account.fullName')} value={fullName} onChange={(e) => setFullName(e.target.value)} minLength={2} maxLength={120} required />
        <Input label={t('account.email')} value={profile.email} readOnly disabled />
        <div className="account__row">
          <Input label={t('account.jobTitle')} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={80} optional />
          <Input label={t('account.phone')} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} inputMode="tel" optional />
        </div>
        <div><Button type="submit" disabled={!valid || !dirty} loading={pending}>{t('account.saveProfile')}</Button></div>
      </form>
    </Card>
  );
}

export function AccountSide({ profile, language, onLanguage }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <div className="account__side">
      <Card>
        <h3 className="card__title">{t('account.preferences')}</h3>
        <div className="account__pref">
          <span>{t('account.language')}</span>
          <span className="account__seg">
            {(['en', 'ar'] as const).map((locale) => (
              <button key={locale} type="button" className="account__segbtn"
                data-on={language === locale} onClick={() => onLanguage(locale)}>
                {locale === 'en' ? 'English' : 'العربية'}
              </button>
            ))}
          </span>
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
          <div className="account__badges">{profile.roles.length ? profile.roles.map((role: string) => <Badge key={role} tone="neutral">{t(`roles.${role}`, { defaultValue: role })}</Badge>) : <span className="account__hint">{t('account.noRoles')}</span>}</div>
          <div className="field__label">{t('account.types')}</div>
          <div className="account__badges">{profile.typeCodes.length ? profile.typeCodes.map((code: string) => <Badge key={code} tone="neutral">{t(`docTypes.${code}`, { defaultValue: code })}</Badge>) : <span className="account__hint">{t('account.noTypes')}</span>}</div>
          <div className="field__label">{t('account.sites')}</div>
          <div className="account__badges">{profile.sites.length ? profile.sites.map((site: PayloadDto) => <Badge key={site.id} tone="neutral">{site.code}</Badge>) : <span className="account__hint">{t('account.noSites')}</span>}</div>
          <span className="account__hint">{t('account.accessNote')}</span>
        </div>
      </Card>
      <RequestAccessCard />
      <SecurityCard />
    </div>
  );
}
