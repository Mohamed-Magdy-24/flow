import type { FormEvent } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { Site, UserWithSites } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';

interface FactoriesView {
  form: { code: string; nameEn: string; nameAr: string };
  dept: { siteId: string; nameEn: string; nameAr: string; managerUserId: string };
  errors: { [key: string]: string };
}

export function useFactoriesPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const allowed = can('manageSites');
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: allowed });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: allowed });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments, enabled: allowed });
  const { state, setter } = useViewModelState<FactoriesView>(() => ({
    form: { code: '', nameEn: '', nameAr: '' },
    dept: { siteId: '', nameEn: '', nameAr: '', managerUserId: '' }, errors: {},
  }));
  const { form, dept, errors } = state;
  const setForm = setter('form'); const setDept = setter('dept'); const setErrors = setter('errors');
  const create = useMutation({
    mutationFn: () => api('/sites', { method: 'POST', body: { ...form, code: form.code.trim().toUpperCase() } }),
    onSuccess: async () => { setForm({ code: '', nameEn: '', nameAr: '' }); setErrors({}); toast('success', t('settings.saved')); await queryClient.invalidateQueries(); },
    onError: (error) => { setErrors(fieldErrors(error)); toast('error', apiError(error)); },
  });
  const toggle = useMutation({
    mutationFn: (site: Site) => api(`/sites/${site.id}`, { method: 'PATCH', body: { active: !site.active } }),
    onSuccess: () => { void queryClient.invalidateQueries(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const assign = useMutation({
    mutationFn: ({ user, siteIds }: { user: UserWithSites; siteIds: string[] }) =>
      api(`/users/${user.id}/sites`, { method: 'PUT', body: { siteIds } }),
    onSuccess: async () => { toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['users'] }); },
    onError: (error) => toast('error', apiError(error)),
  });
  const createDept = useMutation({
    mutationFn: () => queries.createDepartment({
      siteId: dept.siteId, nameEn: dept.nameEn, nameAr: dept.nameAr,
      managerUserId: dept.managerUserId || null,
    }),
    onSuccess: async () => { setDept({ siteId: '', nameEn: '', nameAr: '', managerUserId: '' }); toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['departments'] }); },
    onError: (error) => toast('error', apiError(error)),
  });
  const setManager = useMutation({
    mutationFn: ({ id, managerUserId }: { id: string; managerUserId: string | null }) =>
      queries.updateDepartment(id, { managerUserId }),
    onSuccess: async () => { toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['departments'] }); },
    onError: (error) => toast('error', apiError(error)),
  });
  const onSubmit = (event: FormEvent) => { event.preventDefault(); create.mutate(); };
  return {
    t, i18n, allowed, sites, users, departments, form, setForm, dept, setDept,
    errors, create, toggle, assign, createDept, setManager, onSubmit,
  };
}
