import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Table, type Column } from '../../design-system/components';
import type { Department, Site, UserWithSites } from '../../shared/api/types';

export function FactoryTables({
  sites, onToggle, togglePending,
}: {
  sites: Site[];
  users: UserWithSites[];
  departments: Department[];
  onToggle: (site: Site) => void;
  onAssign: (user: UserWithSites, siteIds: string[]) => void;
  onSetManager: (id: string, managerUserId: string | null) => void;
  togglePending: boolean;
  assignPending: boolean;
  managerPending: boolean;
}) {
  const { t, i18n } = useTranslation();
  const columns: Column<Site>[] = [
    { key: 'code', header: t('common.code'), render: (site) => site.code },
    { key: 'name', header: t('common.name'), render: (site) => i18n.language === 'ar' ? site.nameAr : site.nameEn },
    { key: 'state', header: t('common.status'), render: (site) => <Badge tone={site.active ? 'success' : 'neutral'}>{site.active ? t('common.active') : t('common.inactive')}</Badge> },
    { key: 'act', header: '', render: (site) => <Button size="sm" variant="secondary" disabled={togglePending} onClick={() => onToggle(site)}>{site.active ? t('common.inactive') : t('common.active')}</Button> },
  ];
  return (
    <Card flush><Table columns={columns} rows={sites} rowKey={(site) => site.id} /></Card>
  );
}

export function DepartmentTable({
  sites, users, departments, pending, onSetManager,
}: {
  sites: Site[]; users: UserWithSites[]; departments: Department[];
  pending: boolean; onSetManager: (id: string, managerUserId: string | null) => void;
}) {
  const { t, i18n } = useTranslation();
  return (
    <Card flush>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th scope="col">{t('settings.factory')}</th><th scope="col">{t('common.name')}</th><th scope="col">{t('settings.departmentManager')}</th></tr></thead>
          <tbody>
            {departments.map((department) => (
              <tr key={department.id}>
                <td>{sites.find((site) => site.id === department.siteId)?.code ?? '—'}</td>
                <td>{i18n.language === 'ar' ? department.nameAr : department.nameEn}</td>
                <td>
                  <select className="input" aria-label={`${i18n.language === 'ar' ? department.nameAr : department.nameEn} ${t('settings.departmentManager')}`}
                    value={department.managerUserId ?? ''} disabled={pending}
                    onChange={(event) => onSetManager(department.id, event.target.value || null)}>
                    <option value="">{t('settings.noManagerYet')}</option>
                    {users.map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {departments.length === 0 && <EmptyState title={t('settings.noDepartments')} />}
    </Card>
  );
}

export function UserSiteTable({
  sites, users, pending, onAssign,
}: {
  sites: Site[]; users: UserWithSites[]; pending: boolean;
  onAssign: (user: UserWithSites, siteIds: string[]) => void;
}) {
  const { t } = useTranslation();
  const activeSites = sites.filter((site) => site.active);
  return (
    <Card flush>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th scope="col">{t('common.name')}</th>{activeSites.map((site) => <th key={site.id} scope="col">{site.code}</th>)}</tr></thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.fullName}<div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}>{user.email}</div></td>
                {activeSites.map((site) => (
                  <td key={site.id}>
                    <input type="checkbox" aria-label={`${user.fullName} ${site.code}`} checked={user.siteIds.includes(site.id)} disabled={pending}
                      onChange={(event) => onAssign(user, event.target.checked
                        ? [...user.siteIds, site.id]
                        : user.siteIds.filter((siteId) => siteId !== site.id))} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
