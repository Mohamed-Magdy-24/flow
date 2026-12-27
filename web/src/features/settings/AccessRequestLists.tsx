import type { TFunction } from 'i18next';
import { Avatar, Badge, Button, Card } from '../../design-system/components';
import type { AccessRequestItem } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';
import { accessRequestStatusKey, accessRequestStatusTone } from './accessRequestGrant';

type Label = (code: string) => string;

export function RequestBadges({ item, typeLabel, siteLabel, t, tone = 'info' }: {
  item: AccessRequestItem;
  typeLabel: Label;
  siteLabel: Label;
  t: TFunction;
  tone?: 'info' | 'neutral';
}) {
  return (
    <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      {item.roleCodes.map((code) => <Badge key={code} tone={tone}>{t(`roles.${code}`, { defaultValue: code })}</Badge>)}
      {item.typeCodes.map((code) => <Badge key={code} tone={tone}>{typeLabel(code)}</Badge>)}
      {item.siteIds.map((id) => <Badge key={id} tone={tone}>{siteLabel(id)}</Badge>)}
      {item.capabilityKeys.map((key) => <Badge key={key} tone={tone}>{t(`capabilities.name.${key}`, { defaultValue: key })}</Badge>)}
    </div>
  );
}

function PendingRequestCard({ item, canRoles, pending, ar, t, typeLabel, siteLabel, onReject, onEdit, onApprove }: {
  item: AccessRequestItem;
  canRoles: boolean;
  pending: boolean;
  ar: boolean;
  t: TFunction;
  typeLabel: Label;
  siteLabel: Label;
  onReject: () => void;
  onEdit: () => void;
  onApprove: () => void;
}) {
  const user = item.requester;
  const needsTop = (item.roleCodes.length > 0 || item.capabilityKeys.length > 0) && !canRoles;
  return (
    <Card style={{ marginBlockEnd: 'var(--space-3)' }}>
      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', marginBlockEnd: 'var(--space-3)' }}>
        {user && <Avatar name={user.fullName} userId={user.id} hasPhoto={user.hasAvatar} />}
        <div>
          <div>{user?.fullName ?? '-'} <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)', fontVariantNumeric: 'tabular-nums' }}>{user?.publicId ?? ''}</span></div>
          <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)' }}>
            {user ? [user.jobTitle, user.departmentId ? (ar ? user.departmentNameAr : user.departmentNameEn) : null, user.siteCodes.join(', ') || null, user.email].filter(Boolean).join(' · ') : ''}
          </div>
        </div>
        <span style={{ marginInlineStart: 'auto', color: 'var(--color-text-subtle)', fontSize: 'var(--text-xs)' }}><DateText value={item.createdAt} withTime /></span>
      </div>
      <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
        <div className="field__label">{t('req.current')}</div>
        <RequestBadges item={{ ...item, roleCodes: user?.roleCodes ?? [], typeCodes: user?.typeCodes ?? [], siteIds: [], capabilityKeys: [] }} typeLabel={typeLabel} siteLabel={siteLabel} t={t} tone="neutral" />
        <div className="field__label">{t('req.askedFor')}</div>
        <RequestBadges item={item} typeLabel={typeLabel} siteLabel={siteLabel} t={t} />
        <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{item.reason}</div>
        {needsTop && <div className="field__hint">{t('req.needsTop')}</div>}
        <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
          <Button variant="ghost" size="sm" disabled={pending} onClick={onReject}>{t('req.reject')}</Button>
          <Button variant="secondary" size="sm" disabled={pending || !user} onClick={onEdit}>{t('req.edit')}</Button>
          <Button size="sm" disabled={needsTop || pending} loading={pending} onClick={onApprove}>{t('req.approve')}</Button>
        </div>
      </div>
    </Card>
  );
}

function RequestHistory({ items, t, typeLabel, siteLabel }: {
  items: AccessRequestItem[];
  t: TFunction;
  typeLabel: Label;
  siteLabel: Label;
}) {
  return (
    <Card>
      <h3 className="card__title">{t('req.history')}</h3>
      <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
        {items.map((item) => (
          <div key={item.id} style={{ display: 'grid', gap: 'var(--space-1)' }}>
            <span style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
              <span>{item.requester?.fullName ?? '-'}</span>
              <Badge tone={accessRequestStatusTone(item.status)}>{accessRequestStatusKey(item.status) ? t(accessRequestStatusKey(item.status)!) : item.status || '-'}</Badge>
              {item.decidedByName && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{t('req.decidedBy', { name: item.decidedByName })}</span>}
              <span style={{ marginInlineStart: 'auto', fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}><DateText value={item.createdAt} withTime /></span>
            </span>
            <RequestBadges item={item} typeLabel={typeLabel} siteLabel={siteLabel} t={t} />
            {item.decisionNote && <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>{item.decisionNote}</span>}
          </div>
        ))}
      </div>
    </Card>
  );
}

export function AccessRequestLists({ pendingItems, history, canRoles, isPending, ar, t, typeLabel, siteLabel, onReject, onEdit, onApprove }: {
  pendingItems: AccessRequestItem[];
  history: AccessRequestItem[];
  canRoles: boolean;
  isPending: boolean;
  ar: boolean;
  t: TFunction;
  typeLabel: Label;
  siteLabel: Label;
  onReject: (item: AccessRequestItem) => void;
  onEdit: (item: AccessRequestItem) => void;
  onApprove: (item: AccessRequestItem) => void;
}) {
  return (
    <>
      {pendingItems.map((item) => <PendingRequestCard
        key={item.id}
        item={item}
        canRoles={canRoles}
        pending={isPending}
        ar={ar}
        t={t}
        typeLabel={typeLabel}
        siteLabel={siteLabel}
        onReject={() => onReject(item)}
        onEdit={() => onEdit(item)}
        onApprove={() => onApprove(item)}
      />)}
      {history.length > 0 && <RequestHistory items={history} t={t} typeLabel={typeLabel} siteLabel={siteLabel} />}
    </>
  );
}
