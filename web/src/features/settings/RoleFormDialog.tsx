import { useTranslation } from 'react-i18next';
import { Button, Dialog, Input, Select } from '../../design-system/components';
import type { RoleRecord } from '../../shared/api/types';

export interface RoleForm {
  code: string; nameEn: string; nameAr: string; active: boolean;
  allSites: boolean; siteWideView: boolean; topApprover: boolean;
  adminGrantOnly: boolean; signupOffered: boolean;
  claimScope: RoleRecord['claimScope']; capabilities: string[];
}

const FLAGS = ['allSites', 'siteWideView', 'topApprover', 'adminGrantOnly', 'signupOffered'] as const;

function Check({ label, checked, onChange, hint }: {
  label: string; checked: boolean; onChange: (next: boolean) => void; hint?: string;
}) {
  return (
    <label style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-start', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}{hint && <span style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)' }}>{hint}</span>}</span>
    </label>
  );
}

export function RoleFormDialog({
  editing, form, setForm, errors, ar, byArea, pending, onClose, onSave,
}: {
  editing: RoleRecord | 'new';
  form: RoleForm;
  setForm: (form: RoleForm) => void;
  errors: {[key: string]: string};
  ar: boolean;
  byArea: Record<string, { key: string }[]>;
  pending: boolean;
  onClose: () => void;
  onSave: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog
      title={editing === 'new' ? t('rolesAdmin.newRole') : t('rolesAdmin.editRole', { name: ar ? form.nameAr : form.nameEn })}
      onClose={onClose} wide
      actions={<>
        <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
        <Button loading={pending} onClick={onSave}>{t('common.save')}</Button>
      </>}
    >
      <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)' }}>
          <Input label={t('common.code')} hint={t('rolesAdmin.codeHint')} value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={60}
            pattern="[a-z][a-z0-9_]{1,59}" required disabled={editing !== 'new'} error={errors.code} />
          <Input label={t('settings.nameEn')} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} maxLength={120} required error={errors.nameEn} />
          <Input label={t('settings.nameAr')} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} maxLength={120} required error={errors.nameAr} />
        </div>
        <fieldset style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', display: 'grid', gap: 'var(--space-2)' }}>
          <legend style={{ fontSize: 'var(--text-sm)' }}>{t('rolesAdmin.flags')}</legend>
          {FLAGS.map((flag) => (
            <Check key={flag} label={t(`rolesAdmin.flag.${flag}`)} checked={form[flag]}
              onChange={(next) => setForm({ ...form, [flag]: next })} hint={t(`rolesAdmin.flagHint.${flag}`)} />
          ))}
          {editing !== 'new' && !(editing as RoleRecord).isSystem && (
            <Check label={t('common.active')} checked={form.active}
              onChange={(next) => setForm({ ...form, active: next })} hint={t('rolesAdmin.activeHint')} />
          )}
          <Select label={t('rolesAdmin.claimScope')} value={form.claimScope}
            onChange={(e) => setForm({ ...form, claimScope: e.target.value as RoleForm['claimScope'] })}>
            {(['none', 'global', 'factory', 'department'] as const).map((scope) => (
              <option key={scope} value={scope}>{t(`rolesAdmin.claim.${scope}`)}</option>
            ))}
          </Select>
        </fieldset>
        <fieldset style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-3)', display: 'grid', gap: 'var(--space-3)' }}>
          <legend style={{ fontSize: 'var(--text-sm)' }}>{t('rolesAdmin.bundle')}</legend>
          <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t('rolesAdmin.bundleHint')}</p>
          {Object.entries(byArea).map(([area, items]) => (
            <div key={area} style={{ display: 'grid', gap: 'var(--space-2)' }}>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{t(`capabilities.area.${area}`)}</div>
              <div className="roles-bundle">
                {items.map((capability) => (
                  <Check key={capability.key}
                    label={t(`capabilities.name.${capability.key}`, { defaultValue: capability.key })}
                    checked={form.capabilities.includes(capability.key)}
                    onChange={(next) => setForm({
                      ...form,
                      capabilities: next
                        ? [...form.capabilities, capability.key]
                        : form.capabilities.filter((key) => key !== capability.key),
                    })} />
                ))}
              </div>
            </div>
          ))}
        </fieldset>
      </div>
    </Dialog>
  );
}
