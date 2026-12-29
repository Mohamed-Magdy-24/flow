import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Dialog, FieldGroupLabel, Input, PasswordInput, Select, Table, type Column } from '../../../design-system/components';
import { UserAccountStatus, type Department, type Site, type UserWithSites } from '../../../shared/api/types';
import { CapabilitiesDialog } from '.././CapabilitiesDialog';
import { RoleChecks } from './RoleChecks';

export function UsersTable({
  users,
  admin,
  profileId,
  topApproverCodes,
  permissions,
  siteCode,
  onEdit,
  onCaps,
  onConfirm,
}: {
  users: UserWithSites[];
  admin: boolean;
  profileId?: string;
  topApproverCodes: Set<string>;
  permissions: { suspend: boolean; resetPassword: boolean; sessions: boolean; twoFactor: boolean; delete: boolean };
  siteCode: (id: string) => string;
  onEdit: (u: UserWithSites) => void;
  onCaps: (u: UserWithSites) => void;
  onConfirm: (c: { kind: 'suspend' | 'reactivate' | 'reset' | 'sessions' | 'delete' | 'twoFactor'; user: UserWithSites }) => void;
}) {
  const { t } = useTranslation();
  const holdsTop = (u: UserWithSites) => u.roleCodes.some((r) => topApproverCodes.has(r));
  const columns: Column<UserWithSites>[] = [
    { key: 'name', header: t('common.name'), render: (u) => u.fullName },
    { key: 'email', header: t('settings.email'), render: (u) => u.email },
    { key: 'roles', header: t('settings.roles'), render: (u) => <span style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      {u.roleCodes.map((r) => <Badge key={r} tone="neutral">{t(`roles.${r}`, { defaultValue: r })}</Badge>)}
    </span> },
    { key: 'sites', header: t('settings.sites'), render: (u) => u.siteIds.map(siteCode).join(', ') || '—' },
    { key: 'status', header: t('common.status'), render: (u) => u.status === UserAccountStatus.Disabled
      ? <Badge tone="warning">{t('granular.suspended')}</Badge> : <Badge tone="success">{t('granular.active')}</Badge> },
    { key: 'act', header: '', render: (u) => (
      <span style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        {admin && <Button size="sm" variant="secondary" onClick={() => onEdit(u)}>{t('settings.editRoles')}</Button>}
        {admin && !holdsTop(u) && u.id !== profileId && <Button size="sm" variant="secondary" onClick={() => onCaps(u)}>{t('capabilities.button')}</Button>}
        {!holdsTop(u) && u.id !== profileId && <>
          {permissions.suspend && <Button size="sm" variant="secondary" onClick={() => onConfirm({ kind: u.status === UserAccountStatus.Disabled ? 'reactivate' : 'suspend', user: u })}>{t(u.status === UserAccountStatus.Disabled ? 'granular.reactivate' : 'granular.suspend')}</Button>}
          {permissions.resetPassword && <Button size="sm" variant="secondary" onClick={() => onConfirm({ kind: 'reset', user: u })}>{t('granular.resetPassword')}</Button>}
          {permissions.sessions && <Button size="sm" variant="secondary" onClick={() => onConfirm({ kind: 'sessions', user: u })}>{t('granular.endSessions')}</Button>}
          {permissions.twoFactor && <Button size="sm" variant="secondary" onClick={() => onConfirm({ kind: 'twoFactor', user: u })}>{t('granular.resetTwoFactor')}</Button>}
          {permissions.delete && <Button size="sm" variant="danger" onClick={() => onConfirm({ kind: 'delete', user: u })}>{t('granular.deleteAccount')}</Button>}
        </>}
      </span>
    ) },
  ];
  return <Card><Table columns={columns} rows={users} rowKey={(u) => u.id} /></Card>;
}

export function UsersDialogs(props: {
  controller: ReturnType<typeof import('./useUsersPageController').useUsersPageController>;
  siteRows: Site[];
  deptRows: Department[];
  siteCode: (id: string) => string;
  deptName: (d: Department) => string;
}) {
  const { t } = useTranslation();
  const c = props.controller;
  const createValid = c.form.fullName.trim().length >= 2 && /.+@.+\..+/.test(c.form.email.trim()) && c.form.password.length >= 8 && c.roles.length > 0;
  return (
    <>
      {c.creating && (
        <Dialog title={t('settings.newUser')} onClose={() => c.setCreating(false)} actions={
          <><Button variant="ghost" onClick={() => c.setCreating(false)}>{t('common.cancel')}</Button>
          <Button disabled={!createValid} loading={c.create.isPending} onClick={() => c.create.mutate()}>{t('settings.createUser')}</Button></>
        }>
          <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
            <Input label={t('common.name')} value={c.form.fullName} onChange={(e) => c.setForm({ ...c.form, fullName: e.target.value })} maxLength={200} required error={c.errors.fullName} />
            <Input label={t('settings.email')} type="email" value={c.form.email} onChange={(e) => c.setForm({ ...c.form, email: e.target.value })} maxLength={254} required error={c.errors.email} />
            <PasswordInput label={t('settings.password')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} hint={t('settings.passwordHint')} value={c.form.password} onChange={(e) => c.setForm({ ...c.form, password: e.target.value })} maxLength={128} required error={c.errors.password} />
            <Select label={t('settings.department')} optional value={c.form.departmentId} onChange={(e) => c.setForm({ ...c.form, departmentId: e.target.value })}>
              <option value="">{t('common.none')}</option>
              {props.deptRows.map((d) => <option key={d.id} value={d.id}>{props.siteCode(d.siteId)} · {props.deptName(d)}</option>)}
            </Select>
            <div><div style={{ marginBottom: 'var(--space-2)' }}><FieldGroupLabel label={t('settings.roles')} required /></div><RoleChecks value={c.roles} onChange={c.setRoles} /></div>
            {!createValid && <p style={{ margin: 0, fontSize: 'var(--text-sm)' }}>{t('settings.createUserNeeds')}</p>}
            <div><div style={{ marginBottom: 'var(--space-2)' }}><FieldGroupLabel label={t('settings.sites')} optional /></div>
              <div style={{ display: 'flex', gap: 'var(--space-3)' }}>{props.siteRows.map((s) => (
                <label key={s.id} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
                  <input type="checkbox" checked={c.siteIds.includes(s.id)} onChange={(e) => c.setSiteIds(e.target.checked ? [...c.siteIds, s.id] : c.siteIds.filter((x) => x !== s.id))} />{s.code}
                </label>
              ))}</div>
            </div>
          </div>
        </Dialog>
      )}
      {c.confirm && <Dialog title={t(`granular.confirm.${c.confirm.kind}`, { name: c.confirm.user.fullName })} onClose={() => c.setConfirm(null)}
        actions={<><Button variant="ghost" onClick={() => c.setConfirm(null)}>{t('common.cancel')}</Button><Button variant="danger" loading={c.accountAction.isPending} onClick={() => c.accountAction.mutate(c.confirm!)}>{t('common.confirm', { defaultValue: 'OK' })}</Button></>}>
        <p>{t(`granular.confirmBody.${c.confirm.kind}`)}</p>
      </Dialog>}
      {c.tempPw && <Dialog title={t('granular.tempPasswordTitle')} onClose={() => c.setTempPw(null)} actions={<Button onClick={() => c.setTempPw(null)}>{t('common.close', { defaultValue: 'Close' })}</Button>}>
        <p>{t('granular.tempPasswordNote')}</p><code dir="ltr" style={{ display: 'block', padding: 'var(--space-3)' }}>{c.tempPw}</code>
      </Dialog>}
      {c.capsFor && <CapabilitiesDialog user={c.capsFor} sites={props.siteRows} onClose={() => c.setCapsFor(null)} />}
      {c.editing && <Dialog title={t('settings.editRolesFor', { name: c.editing.fullName })} onClose={() => c.setEditing(null)}
        actions={<><Button variant="ghost" onClick={() => c.setEditing(null)}>{t('common.cancel')}</Button><Button disabled={c.editRoles.length === 0} loading={c.saveRoles.isPending} onClick={() => c.saveRoles.mutate()}>{t('common.save')}</Button></>}>
        <RoleChecks value={c.editRoles} onChange={c.setEditRoles} />
      </Dialog>}
    </>
  );
}
