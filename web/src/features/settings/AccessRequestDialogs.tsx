import type { TFunction } from 'i18next';
import { Button, Dialog, Textarea } from '../../design-system/components';
import type { AccessRequestItem } from '../../shared/api/types';

interface CheckItem {
  key: string;
  label: string;
}

function Checks({ items, value, onChange }: { items: CheckItem[]; value: string[]; onChange: (value: string[]) => void }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
      {items.map((item) => (
        <label key={item.key} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
          <input type="checkbox" checked={value.includes(item.key)} onChange={(event) => onChange(event.target.checked ? [...value, item.key] : value.filter((key) => key !== item.key))} />
          {item.label}
        </label>
      ))}
    </div>
  );
}

/** The refused parts of a grant that have no input of their own: a checkbox group, named. */
const GROUP_LABELS: { [field: string]: string } = {
  roleCodes: 'req.roles', typeCodes: 'req.types', siteIds: 'req.sites', capabilityKeys: 'req.caps',
};

function RefusedGroups({ refusal, t }: { refusal?: { [field: string]: string }; t: TFunction }) {
  const rows = Object.entries(refusal ?? {}).filter(([field]) => GROUP_LABELS[field] !== undefined);
  if (rows.length === 0) return null;
  return (
    <ul role="alert" style={{ margin: 0, paddingInlineStart: 'var(--space-4)' }}>
      {rows.map(([field, reason]) => <li key={field}>{t('req.refusedField', { field: t(GROUP_LABELS[field] as string), reason })}</li>)}
    </ul>
  );
}

export function EditAccessRequestDialog({ item, canRoles, pending, saveDisabled, roleItems, typeItems, siteItems, capabilityItems, roleCodes, typeCodes, siteIds, capabilityKeys, note, t, onRoleCodes, onTypeCodes, onSiteIds, onCapabilityKeys, onNote, onClose, onSave, refusal }: {
  item: AccessRequestItem;
  canRoles: boolean;
  pending: boolean;
  saveDisabled: boolean;
  roleItems: CheckItem[];
  typeItems: CheckItem[];
  siteItems: CheckItem[];
  capabilityItems: CheckItem[];
  roleCodes: string[];
  typeCodes: string[];
  siteIds: string[];
  capabilityKeys: string[];
  note: string;
  t: TFunction;
  onRoleCodes: (value: string[]) => void;
  onTypeCodes: (value: string[]) => void;
  onSiteIds: (value: string[]) => void;
  onCapabilityKeys: (value: string[]) => void;
  onNote: (value: string) => void;
  onClose: () => void;
  onSave: () => void;
  refusal?: { [field: string]: string };
}) {
  return (
    <Dialog title={t('req.edit')} onClose={onClose} actions={<><Button variant="ghost" disabled={pending} onClick={onClose}>{t('common.cancel')}</Button><Button loading={pending} disabled={saveDisabled} onClick={onSave}>{t('req.approve')}</Button></>}>
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        {canRoles && <div><div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.roles')}</div><Checks items={roleItems} value={roleCodes} onChange={onRoleCodes} /></div>}
        <div><div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.types')}</div><Checks items={typeItems} value={typeCodes} onChange={onTypeCodes} /></div>
        <div><div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.sites')}</div><Checks items={siteItems} value={siteIds} onChange={onSiteIds} /></div>
        {canRoles && item.capabilityKeys.length > 0 && <div><div className="field__label" style={{ marginBottom: 'var(--space-2)' }}>{t('req.caps')}</div><Checks items={capabilityItems} value={capabilityKeys} onChange={onCapabilityKeys} /></div>}
        {saveDisabled && <div className="field__hint" role="status">{t('req.nothingChosen')}</div>}
        <RefusedGroups refusal={refusal} t={t} />
        <Textarea label={t('req.note')} value={note} onChange={(event) => onNote(event.target.value)} maxLength={500} optional error={refusal?.note} />
      </div>
    </Dialog>
  );
}

export function RejectAccessRequestDialog({ pending, note, t, onNote, onClose, onReject, refusal }: {
  pending: boolean;
  note: string;
  t: TFunction;
  onNote: (value: string) => void;
  onClose: () => void;
  onReject: () => void;
  refusal?: { [field: string]: string };
}) {
  return (
    <Dialog title={t('req.rejectTitle')} onClose={onClose} actions={<><Button variant="ghost" disabled={pending} onClick={onClose}>{t('common.cancel')}</Button><Button variant="danger" loading={pending} onClick={onReject}>{t('req.reject')}</Button></>}>
      <Textarea label={t('req.note')} value={note} onChange={(event) => onNote(event.target.value)} maxLength={500} optional error={refusal?.note} />
    </Dialog>
  );
}

export function ConfirmApproveAccessRequestDialog({ item, pending, t, onClose, onConfirm }: {
  item: AccessRequestItem;
  pending: boolean;
  t: TFunction;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog title={t('req.approve')} onClose={onClose} actions={<><Button variant="ghost" disabled={pending} onClick={onClose}>{t('common.cancel')}</Button><Button loading={pending} onClick={onConfirm}>{t('common.confirm')}</Button></>}>
      <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
        {item.requester && <div>{item.requester.fullName}</div>}
        <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{item.reason}</div>
      </div>
    </Dialog>
  );
}
