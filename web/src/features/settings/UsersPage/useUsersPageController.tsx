import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/client';
import type { UserWithSites } from '../../../shared/api/types';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { useToast } from '../../../design-system/components';

export function useUsersPageController() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<null | { kind: 'suspend' | 'reactivate' | 'reset' | 'sessions' | 'delete' | 'twoFactor'; user: UserWithSites }>(null);
  const [tempPw, setTempPw] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<UserWithSites | null>(null);
  const [capsFor, setCapsFor] = useState<UserWithSites | null>(null);
  const [form, setForm] = useState({ fullName: '', email: '', password: '', departmentId: '' });
  const [roles, setRoles] = useState<string[]>(['standard_user']);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [editRoles, setEditRoles] = useState<string[]>([]);
  const [errors, setErrors] = useState<{[key: string]: string}>({});
  const refreshPeople = async () => {
    await queryClient.invalidateQueries({ queryKey: ['users-admin'] });
    await queryClient.invalidateQueries({ queryKey: ['users'] });
    await queryClient.invalidateQueries({ queryKey: ['access-users'] });
  };
  const accountAction = useMutation({
    mutationFn: async (c: { kind: 'suspend' | 'reactivate' | 'reset' | 'sessions' | 'delete' | 'twoFactor'; user: UserWithSites }) => {
      if (c.kind === 'suspend' || c.kind === 'reactivate') return api(`/access/users/${c.user.id}/status`, { method: 'PATCH', body: { status: c.kind === 'suspend' ? 'disabled' : 'active' } });
      if (c.kind === 'reset') return api<{ temporaryPassword: string }>(`/access/users/${c.user.id}/password-reset`, { method: 'POST' });
      if (c.kind === 'delete') return api(`/access/users/${c.user.id}`, { method: 'DELETE' });
      if (c.kind === 'twoFactor') return api(`/access/users/${c.user.id}/totp-reset`, { method: 'POST' });
      return api(`/access/users/${c.user.id}/sessions`, { method: 'DELETE' });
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
    mutationFn: () => api('/users', { method: 'POST', body: { ...form, email: form.email.trim(), departmentId: form.departmentId || undefined, roleCodes: roles, siteIds } }),
    onSuccess: async () => {
      setCreating(false); setForm({ fullName: '', email: '', password: '', departmentId: '' });
      setRoles(['standard_user']); setSiteIds([]); setErrors({});
      toast('success', t('settings.saved')); await refreshPeople();
    },
    onError: (e) => { setErrors(fieldErrors(e)); toast('error', apiError(e)); },
  });
  const saveRoles = useMutation({
    mutationFn: () => api(`/users/${editing!.id}/roles`, { method: 'PUT', body: { roleCodes: editRoles } }),
    onSuccess: async () => { setEditing(null); toast('success', t('settings.saved')); await refreshPeople(); },
    onError: (e) => toast('error', apiError(e)),
  });
  return { t, confirm, setConfirm, tempPw, setTempPw, creating, setCreating, editing, setEditing,
    capsFor, setCapsFor, form, setForm, roles, setRoles, siteIds, setSiteIds, editRoles, setEditRoles,
    errors, setErrors, accountAction, create, saveRoles };
}
