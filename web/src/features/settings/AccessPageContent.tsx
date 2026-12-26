import type { TFunction } from 'i18next';
import { AccessUserEditor, AccessUsersTable } from './AccessPageParts';
import type { queries } from '../../shared/api/queries';
import type { AccessUser, RoleDetail } from '../../shared/api/types';

type Options = Awaited<ReturnType<typeof queries.accessOptions>>;

export function AccessPageContent({ users, options, roleDetails, editing, refusal, canRoles, pending, typeCodes, siteIds, roleCodes, departmentId, ar, t, onEdit, onTypeCodes, onSiteIds, onRoleCodes, onDepartmentId, onClose, onSave }: {
  users: AccessUser[];
  options: Options;
  roleDetails: RoleDetail[];
  editing: AccessUser | null;
  refusal: string | null;
  canRoles: boolean;
  pending: boolean;
  typeCodes: string[];
  siteIds: string[];
  roleCodes: string[];
  departmentId: string;
  ar: boolean;
  t: TFunction;
  onEdit: (user: AccessUser) => void;
  onTypeCodes: (value: string[]) => void;
  onSiteIds: (value: string[]) => void;
  onRoleCodes: (value: string[]) => void;
  onDepartmentId: (value: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const typeLabel = (code: string) => t(`docTypes.${code}`, { defaultValue: options.types.find((type) => type.code === code)?.[ar ? 'nameAr' : 'nameEn'] ?? code });
  const siteCode = (id: string) => options.sites.find((site) => site.id === id)?.code ?? '?';
  const roleName = (role: RoleDetail) => t(`roles.${role.code}`, { defaultValue: ar ? role.nameAr : role.nameEn });
  const roleItems = roleDetails.filter((role) => !role.topApprover).map((role) => ({ key: role.code, label: roleName(role), locked: role.adminGrantOnly }));
  const lockedRoleNames = roleDetails.filter((role) => role.adminGrantOnly).map(roleName);
  const locked = editing ? editing.roleCodes.some((role) => role !== 'standard_user') && !canRoles : false;
  return (
    <>
      <AccessUsersTable users={users} t={t} typeLabel={typeLabel} siteCode={siteCode} onEdit={onEdit} />
      {editing && <AccessUserEditor
        editing={editing}
        canRoles={canRoles}
        locked={locked}
        refusal={refusal}
        pending={pending}
        typeItems={options.types.map((type) => ({ key: type.code, label: typeLabel(type.code) }))}
        siteItems={options.sites.map((site) => ({ key: site.id, label: `${site.code} · ${ar ? site.nameAr : site.nameEn}` }))}
        roleItems={roleItems}
        lockedRoleNames={lockedRoleNames}
        departments={options.departments}
        typeCodes={typeCodes}
        siteIds={siteIds}
        roleCodes={roleCodes}
        departmentId={departmentId}
        ar={ar}
        t={t}
        siteCode={siteCode}
        onTypeCodes={onTypeCodes}
        onSiteIds={onSiteIds}
        onRoleCodes={onRoleCodes}
        onDepartmentId={onDepartmentId}
        onClose={onClose}
        onSave={onSave}
      />}
    </>
  );
}
