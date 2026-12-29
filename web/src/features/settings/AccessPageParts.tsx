import type { TFunction } from 'i18next';
import { Avatar, Badge, Button, Card, Dialog, EmptyState, Select, Table, type Column } from '../../design-system/components';
import type { AccessUser } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';

interface CheckItem {
  key: string;
  label: string;
  locked?: boolean;
}

function Checks({ items, value, onChange, lockedReason }: {
  items: CheckItem[];
  value: string[];
  onChange: (value: string[]) => void;
  lockedReason?: string;
}) {
  return (
    <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
        {items.map((item) => (
          <label key={item.key} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: item.locked ? 'not-allowed' : 'pointer', opacity: item.locked ? 0.55 : 1 }} title={item.locked ? lockedReason : undefined}>
            <input type="checkbox" checked={value.includes(item.key)} disabled={item.locked === true} onChange={(event) => onChange(event.target.checked ? [...value, item.key] : value.filter((key) => key !== item.key))} />
            {item.label}
          </label>
        ))}
      </div>
      {lockedReason && items.some((item) => item.locked) && <div className="field__hint">{lockedReason}</div>}
    </div>
  );
}

export function AccessUsersTable({ users, t, typeLabel, siteCode, onEdit }: {
  users: AccessUser[];
  t: TFunction;
  typeLabel: (code: string) => string;
  siteCode: (id: string) => string;
  onEdit: (user: AccessUser) => void;
}) {
  const columns: Column<AccessUser>[] = [
    { key: 'user', header: t('access.user'), render: (user) => <span style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}><Avatar name={user.fullName} userId={user.id} hasPhoto={user.hasAvatar} /><span><div>{user.fullName}</div><div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)' }}>{user.email}</div></span></span> },
    { key: 'id', header: t('access.id'), render: (user) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{user.publicId}</span> },
    { key: 'status', header: t('access.status'), render: (user) => user.roleCodes.length === 0 && user.typeCodes.length === 0 ? <Badge tone="warning">{t('access.pending')}</Badge> : <Badge tone="success">{t('access.active')}</Badge> },
    { key: 'types', header: t('access.canCreate'), render: (user) => user.typeCodes.length ? <span style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>{user.typeCodes.map((code) => <Badge key={code} tone="neutral">{typeLabel(code)}</Badge>)}</span> : '—' },
    { key: 'sites', header: t('settings.sites'), render: (user) => user.siteIds.map(siteCode).join(', ') || '—' },
    { key: 'joined', header: t('access.joined'), render: (user) => <DateText value={user.createdAt} withTime /> },
    { key: 'act', header: '', render: (user) => <Button size="sm" variant="secondary" onClick={() => onEdit(user)}>{t('access.edit')}</Button> },
  ];
  return <Card>{users.length ? <Table columns={columns} rows={users} rowKey={(user) => user.id} /> : <EmptyState title={t('access.noUsers')} />}</Card>;
}

export function AccessUserEditor({ editing, canRoles, locked, refusal, pending, typeItems, siteItems, roleItems, lockedRoleNames, departments, typeCodes, siteIds, roleCodes, departmentId, ar, t, siteCode, onTypeCodes, onSiteIds, onRoleCodes, onDepartmentId, onClose, onSave }: {
  editing: AccessUser;
  canRoles: boolean;
  locked: boolean;
  refusal: string | null;
  pending: boolean;
  typeItems: CheckItem[];
  siteItems: CheckItem[];
  roleItems: CheckItem[];
  lockedRoleNames: string[];
  departments: { id: string; siteId: string; nameAr: string; nameEn: string }[];
  typeCodes: string[];
  siteIds: string[];
  roleCodes: string[];
  departmentId: string;
  ar: boolean;
  t: TFunction;
  siteCode: (id: string) => string;
  onTypeCodes: (value: string[]) => void;
  onSiteIds: (value: string[]) => void;
  onRoleCodes: (value: string[]) => void;
  onDepartmentId: (value: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Dialog title={t('access.editFor', { name: editing.fullName })} onClose={onClose} actions={<><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button disabled={locked} loading={pending} onClick={onSave}>{t('common.save')}</Button></>}>
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        {locked && <div className="field__hint">{t('access.rolesLocked')}</div>}
        <div><div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('access.types')}</div><Checks items={typeItems} value={typeCodes} onChange={onTypeCodes} /></div>
        <div><div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('access.sites')}</div><Checks items={siteItems} value={siteIds} onChange={onSiteIds} /></div>
        <Select label={t('settings.department')} hint={t('access.departmentHint')} optional value={departmentId} onChange={(event) => onDepartmentId(event.target.value)}>
          <option value="">{t('common.none')}</option>
          {departments.filter((department) => siteIds.includes(department.siteId) || department.id === departmentId).map((department) => (
            <option key={department.id} value={department.id}>{siteCode(department.siteId)} · {ar ? department.nameAr : department.nameEn}</option>
          ))}
        </Select>
        {canRoles && <div>
          <div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('access.roles')}</div>
          {refusal && <div className="field__error" role="alert" style={{ marginBottom: 'var(--space-2)' }}>{refusal}</div>}
          <Checks items={roleItems} value={roleCodes} onChange={onRoleCodes} lockedReason={t('access.topRoleLocked', { roles: lockedRoleNames.join(', ') })} />
        </div>}
      </div>
    </Dialog>
  );
}
