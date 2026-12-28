import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import type { RoleRecord } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import type { RoleForm } from './RoleFormDialog';
import { usePendingOutcomeNotice } from './usePendingChanges';

export const EMPTY_ROLE: RoleForm = {
  code: '', nameEn: '', nameAr: '', active: true,
  allSites: false, siteWideView: false, topApprover: false,
  adminGrantOnly: false, signupOffered: false, claimScope: 'none', capabilities: [],
};

/**
 * The save request for a role. Create carries no `active` — the route's
 * schema is strict and a new role starts active; update carries `active`
 * and no code. (The mobile draft splits the same way.)
 */
export function roleSaveRequest(editing: RoleRecord | 'new', form: RoleForm): {
  path: string; method: 'POST' | 'PUT'; body: { [key: string]: unknown };
} {
  const { code, active, ...rest } = form;
  return editing === 'new'
    ? { path: '/roles', method: 'POST', body: { code: code.trim().toLowerCase(), ...rest } }
    : { path: `/roles/${code}`, method: 'PUT', body: { ...rest, active } };
}

interface RolesView { editing: RoleRecord | 'new' | null; form: RoleForm; errors: { [key: string]: string } }

export function useRolesPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const allowed = can('manageUserRoles');
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => queries.roles(), enabled: allowed });
  const { state, setter } = useViewModelState<RolesView>(() => ({ editing: null, form: EMPTY_ROLE, errors: {} }));
  const { editing, form, errors } = state;
  const setEditing = setter('editing'); const setForm = setter('form'); const setErrors = setter('errors');
  const open = (role: RoleRecord | 'new') => {
    setErrors({});
    setForm(role === 'new' ? EMPTY_ROLE : {
      code: role.code, nameEn: role.nameEn, nameAr: role.nameAr, active: role.active,
      allSites: role.allSites, siteWideView: role.siteWideView, topApprover: role.topApprover,
      adminGrantOnly: role.adminGrantOnly, signupOffered: role.signupOffered,
      claimScope: role.claimScope, capabilities: [...role.capabilities],
    });
    setEditing(role);
  };
  const noticePending = usePendingOutcomeNotice();
  const save = useMutation({
    mutationFn: () => {
      const request = roleSaveRequest(editing as RoleRecord | 'new', form);
      return queries.saveRole(request);
    },
    onSuccess: async (result) => {
      setEditing(null);
      if (!(await noticePending(result))) toast('success', t('settings.saved'));
      await queryClient.invalidateQueries({ queryKey: ['roles'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    },
    onError: (error) => { setErrors(fieldErrors(error)); toast('error', apiError(error)); },
  });
  const caps = (profile?.catalog?.capabilities ?? []).filter((capability) => capability.enforced);
  const byArea = new Map<string, typeof caps>();
  for (const capability of caps) {
    byArea.set(capability.area, [...(byArea.get(capability.area) ?? []), capability]);
  }
  return { t, allowed, roles, editing, setEditing, form, setForm, errors, ar: i18n.language === 'ar',
    byArea, open, save };
}
