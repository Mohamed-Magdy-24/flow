import { Input, PasswordInput, Select } from '../../design-system/components';
import type { useLoginPage } from './useLoginPage';

type LoginModel = ReturnType<typeof useLoginPage>;

/** Registration-only fields: confirm password, role, department/factory, activation code, position. */
export function LoginRegisterFields({ model }: { model: LoginModel }) {
  const {
    t, i18n, mode, confirm, jobTitle, error, roleCode, departmentId, siteId, activationCode,
    options, setConfirm, setJobTitle, setRoleCode, setDepartmentId, setSiteId, setActivationCode,
    needsDepartment, freeDepartments, freeSites, roleName,
  } = model;
  return (
    <>
          {mode === 'register' && <PasswordInput label={t('register.confirm')} showLabel={t('common.showPassword')} hideLabel={t('common.hidePassword')} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required error={error ?? undefined} />}
          {mode === 'register' && (
            <Select label={t('register.role')} value={roleCode} onChange={(e) => { setRoleCode(e.target.value); setDepartmentId(''); setSiteId(''); }}>
              {(options?.roles ?? [{ code: 'standard_user', nameEn: 'Standard User', nameAr: 'مستخدم' }]).map((r) => (
                <option key={r.code} value={r.code}>
                  {roleName(r)}
                </option>
              ))}
            </Select>
          )}
          {mode === 'register' && options?.administratorNeedsCode && (
            <p className="login__note">{t('register.firstAdminNote')}</p>
          )}
          {mode === 'register' && needsDepartment && (
            <Select label={t('register.department')} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
              <option value="" disabled>
                {t('register.departmentPlaceholder')}
              </option>
              {freeDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.siteCode} · {i18n.language === 'ar' ? d.nameAr : d.nameEn}
                </option>
              ))}
            </Select>
          )}
          {mode === 'register' && roleCode === 'factory_manager' && (
            <Select label={t('register.factory')} value={siteId} onChange={(e) => setSiteId(e.target.value)} required>
              <option value="" disabled>
                {t('register.factoryPlaceholder')}
              </option>
              {freeSites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {i18n.language === 'ar' ? s.nameAr : s.nameEn}
                </option>
              ))}
            </Select>
          )}
          {mode === 'register' && roleCode === 'administrator' && (
            <Input label={t('register.activationCode')} hint={t('register.activationCodeHint')} autoComplete="off" value={activationCode} onChange={(e) => setActivationCode(e.target.value)} required maxLength={20} />
          )}
          {mode === 'register' && <Input label={t('register.position')} autoComplete="organization-title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required minLength={2} maxLength={80} />}
    </>
  );
}
