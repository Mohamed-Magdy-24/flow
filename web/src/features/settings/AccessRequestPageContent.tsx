import type { TFunction } from 'i18next';
import { Card, EmptyState } from '../../design-system/components';
import type { queries } from '../../shared/api/queries';
import type { AccessRequestItem } from '../../shared/api/types';
import { AccessRequestLists } from './AccessRequestLists';
import { isPendingAccessRequest } from './accessRequestGrant';
import { ConfirmApproveAccessRequestDialog, EditAccessRequestDialog, RejectAccessRequestDialog } from './AccessRequestDialogs';

type Options = Awaited<ReturnType<typeof queries.accessRequestOptions>>;

export function AccessRequestPageContent({ items, options, canRoles, pending, ar, editing, rejecting, confirming, editSaveDisabled, roleCodes, typeCodes, siteIds, capabilityKeys, note, refusal, t, onEdit, onReject, onApprove, onRoleCodes, onTypeCodes, onSiteIds, onCapabilityKeys, onNote, onCloseEdit, onSave, onCloseReject, onConfirmReject, onCloseConfirm, onConfirmApprove }: {
  items: AccessRequestItem[];
  options: Options;
  canRoles: boolean;
  pending: boolean;
  ar: boolean;
  editing: AccessRequestItem | null;
  rejecting: AccessRequestItem | null;
  confirming: AccessRequestItem | null;
  editSaveDisabled: boolean;
  roleCodes: string[];
  typeCodes: string[];
  siteIds: string[];
  capabilityKeys: string[];
  note: string;
  refusal: { [field: string]: string } | null;
  t: TFunction;
  onEdit: (item: AccessRequestItem) => void;
  onReject: (item: AccessRequestItem) => void;
  onApprove: (item: AccessRequestItem) => void;
  onRoleCodes: (value: string[]) => void;
  onTypeCodes: (value: string[]) => void;
  onSiteIds: (value: string[]) => void;
  onCapabilityKeys: (value: string[]) => void;
  onNote: (value: string) => void;
  onCloseEdit: () => void;
  onSave: () => void;
  onCloseReject: () => void;
  onConfirmReject: () => void;
  onCloseConfirm: () => void;
  onConfirmApprove: () => void;
}) {
  const pendingItems = items.filter(isPendingAccessRequest);
  const history = items.filter((item) => item.status !== 'pending');
  const typeLabel = (code: string) => t(`docTypes.${code}`, { defaultValue: options.types.find((type) => type.code === code)?.[ar ? 'nameAr' : 'nameEn'] ?? code });
  const siteLabel = (id: string) => options.sites.find((site) => site.id === id)?.code ?? '?';
  return (
    <>
      {pendingItems.length === 0 && history.length === 0 && <Card><EmptyState title={t('req.empty')} /></Card>}
      <AccessRequestLists pendingItems={pendingItems} history={history} canRoles={canRoles} isPending={pending} ar={ar} t={t} typeLabel={typeLabel} siteLabel={siteLabel} onReject={onReject} onEdit={onEdit} onApprove={onApprove} />
      {editing && <EditAccessRequestDialog
        item={editing}
        canRoles={canRoles}
        pending={pending}
        saveDisabled={editSaveDisabled}
        roleItems={options.roles.map((role) => ({ key: role, label: t(`roles.${role}`, { defaultValue: role }) }))}
        typeItems={options.types.map((type) => ({ key: type.code, label: typeLabel(type.code) }))}
        siteItems={options.sites.map((site) => ({ key: site.id, label: `${site.code} · ${ar ? site.nameAr : site.nameEn}` }))}
        capabilityItems={editing.capabilityKeys.map((key) => ({ key, label: t(`capabilities.name.${key}`, { defaultValue: key }) }))}
        roleCodes={roleCodes}
        typeCodes={typeCodes}
        siteIds={siteIds}
        capabilityKeys={capabilityKeys}
        note={note}
        refusal={refusal ?? undefined}
        t={t}
        onRoleCodes={onRoleCodes}
        onTypeCodes={onTypeCodes}
        onSiteIds={onSiteIds}
        onCapabilityKeys={onCapabilityKeys}
        onNote={onNote}
        onClose={onCloseEdit}
        onSave={onSave}
      />}
      {rejecting && <RejectAccessRequestDialog pending={pending} note={note} refusal={refusal ?? undefined} t={t} onNote={onNote} onClose={onCloseReject} onReject={onConfirmReject} />}
      {confirming && <ConfirmApproveAccessRequestDialog item={confirming} pending={pending} t={t} onClose={onCloseConfirm} onConfirm={onConfirmApprove} />}
    </>
  );
}
