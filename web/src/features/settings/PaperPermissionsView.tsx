import type { TFunction } from 'i18next';
import { Avatar, Badge, Button, Card, Dialog, EmptyState, Table, type Column } from '../../design-system/components';
import type { PaperPermissionPerson } from '../../shared/api/types';
import { queries } from '../../shared/api/queries';

type PermissionsData = Awaited<ReturnType<typeof queries.paperPermissions>>;
type Site = PermissionsData['sites'][number];
type Kind = PermissionsData['kinds'][number];

export function PaperPermissionsTable({ users, siteCode, summary, t, onEdit }: {
  users: PaperPermissionPerson[];
  siteCode: (id: string) => string;
  summary: (user: PaperPermissionPerson) => string;
  t: TFunction;
  onEdit: (user: PaperPermissionPerson) => void;
}) {
  const columns: Column<PaperPermissionPerson>[] = [
    {
      key: 'user', header: t('paper.person'),
      render: (user) => <span className="paper-perms__person"><Avatar name={user.fullName} userId={user.id} hasPhoto={false} /><span><div>{user.fullName}</div><div className="paper-perms__id">{user.publicId}</div></span></span>,
    },
    { key: 'factories', header: t('paper.factories'), render: (user) => user.siteIds.length ? <span className="paper-perms__badges">{user.siteIds.map((id) => <Badge key={id} tone="neutral">{siteCode(id)}</Badge>)}</span> : '—' },
    { key: 'rights', header: t('paper.rights'), render: (user) => <span className="paper-perms__rights">{summary(user)}</span> },
    { key: 'act', header: '', render: (user) => <Button size="sm" variant="secondary" onClick={() => onEdit(user)}>{t('paper.edit')}</Button> },
  ];
  return <Card>{users.length ? <Table columns={columns} rows={users} rowKey={(user) => user.id} /> : <EmptyState title={t('paper.noUsers')} />}</Card>;
}

export function PaperPermissionsEditor({ editing, factories, siteKinds, routeKinds, has, toggle, siteName, kindLabel, t, pending, onClose, onSave }: {
  editing: PaperPermissionPerson;
  factories: Site[];
  siteKinds: Kind[];
  routeKinds: Kind[];
  has: (permission: string, siteId: string, counterpartSiteId?: string | null) => boolean;
  toggle: (permission: string, siteId: string, counterpartSiteId?: string | null) => void;
  siteName: (id: string) => string;
  kindLabel: (code: string) => string;
  t: TFunction;
  pending: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Dialog title={t('paper.editFor', { name: editing.fullName })} onClose={onClose} actions={<><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button loading={pending} onClick={onSave}>{t('common.save')}</Button></>}>
      <div className="paper-perms__dialog">
        <p className="paper-perms__hint">{t('paper.hint')}</p>
        {factories.length === 0 ? <p className="paper-perms__hint">{t('paper.noFactory')}</p> : factories.map((site) => (
          <section key={site.id} className="paper-perms__group">
            <h4 className="paper-perms__groupTitle">{site.code} · {siteName(site.id)}</h4>
            <div className="paper-perms__checks">
              {siteKinds.map((kind) => <label key={kind.code} className="paper-perms__check"><input type="checkbox" checked={has(kind.code, site.id)} onChange={() => toggle(kind.code, site.id)} />{kindLabel(kind.code)}</label>)}
            </div>
            {factories.some((other) => other.id !== site.id) && routeKinds.map((kind) => (
              <div key={kind.code} className="paper-perms__route">
                <span className="paper-perms__routeLabel">{t('paper.sendFrom', { code: site.code })}</span>
                <div className="paper-perms__checks">
                  {factories.filter((other) => other.id !== site.id).map((other) => <label key={other.id} className="paper-perms__check"><input type="checkbox" checked={has(kind.code, site.id, other.id)} onChange={() => toggle(kind.code, site.id, other.id)} />{other.code}</label>)}
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </Dialog>
  );
}
