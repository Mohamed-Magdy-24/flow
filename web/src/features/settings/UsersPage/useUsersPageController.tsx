import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { queries } from '../../../shared/api/queries';
import { UserAccountStatus, type UserWithSites } from '../../../shared/api/types';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { useToast } from '../../../design-system/components';

type UserConfirmKind = 'suspend' | 'reactivate' | 'reset' | 'sessions' | 'delete' | 'twoFactor';
interface UsersView {
  confirm: { kind: UserConfirmKind; user: UserWithSites } | null; tempPw: string | null;
  creating: boolean; editing: UserWithSites | null; capsFor: UserWithSites | null;
  form: { fullName: string; email: string; password: string; departmentId: string };
  roles: string[]; siteIds: string[]; editRoles: string[]; errors: { [key: string]: string };
}

export function useUsersPageController() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState<UsersView>(() => ({
    confirm: null, tempPw: null, creating: false, editing: null, capsFor: null,
    form: { fullName: '', email: '', password: '', departmentId: '' },
    roles: ['standard_user'], siteIds: [], editRoles: [], errors: {},
  }));
  const { confirm, tempPw, creating, editing, capsFor, form, roles, siteIds, editRoles, errors } = state;
  const setConfirm = setter('confirm'); const setTempPw = setter('tempPw'); const setCreating = setter('creating');
  const setEditing = setter('editing'); const setCapsFor = setter('capsFor'); const setForm = setter('form');
  const setRoles = setter('roles'); const setSiteIds = setter('siteIds');
  const setEditRoles = setter('editRoles'); const setErrors = setter('errors');
  const refreshPeople = async () => {
    await queryClient.invalidateQueries({ queryKey: ['users-admin'] });
    await queryClient.invalidateQueries({ queryKey: ['users'] });
    await queryClient.invalidateQueries({ queryKey: ['access-users'] });
  };
  const accountAction = useMutation({
    mutationFn: async (c: { kind: 'suspend' | 'reactivate' | 'reset' | 'sessions' | 'delete' | 'twoFactor'; user: UserWithSites }) => {
      if (c.kind === 'suspend' || c.kind === 'reactivate') return queries.setUserStatus(c.user.id, c.kind === 'suspend' ? UserAccountStatus.Disabled : UserAccountStatus.Active);
      if (c.kind === 'reset') return queries.resetUserPassword(c.user.id);
      if (c.kind === 'delete') return queries.deleteAccessUser(c.user.id);
      if (c.kind === 'twoFactor') return queries.resetUserTotp(c.user.id);
      return queries.endUserSessions(c.user.id);
    },
    onSuccess: async (r, c) => {
      setConfirm(null);
      if (c.kind === 'reset') setTempPw((r as { temporaryPassword: string }).temporaryPassword);
      else toast('success', t('granular.done'));
      await refreshPeople();
    },
    onError: (e) => { setConfirm(null); toast('error', apiError(e)); },
  });
  const create = useMutation({
    mutationFn: () => queries.createUser({ ...form, email: form.email.trim(), departmentId: form.departmentId || undefined, roleCodes: roles, siteIds }),
    onSuccess: async () => {
      setCreating(false); setForm({ fullName: '', email: '', password: '', departmentId: '' });
      setRoles(['standard_user']); setSiteIds([]); setErrors({});
      toast('success', t('settings.saved')); await refreshPeople();
    },
    onError: (e) => { setErrors(fieldErrors(e)); toast('error', apiError(e)); },
  });
  const saveRoles = useMutation({
    mutationFn: () => queries.setUserRoles(editing!.id, editRoles),
    onSuccess: async () => { setEditing(null); toast('success', t('settings.saved')); await refreshPeople(); },
    onError: (e) => toast('error', apiError(e)),
  });
  return { t, confirm, setConfirm, tempPw, setTempPw, creating, setCreating, editing, setEditing,
    capsFor, setCapsFor, form, setForm, roles, setRoles, siteIds, setSiteIds, editRoles, setEditRoles,
    errors, setErrors, accountAction, create, saveRoles };
}
