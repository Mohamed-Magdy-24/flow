import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import type { EtaProfile } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import { EMPTY_ETA_FORM, etaFormFromProfile, etaProfilePayload, type EtaFormState } from './EtaSettingsModel';

export interface EtaSiteOption {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
}

interface EtaProfileView { siteId: string; form: EtaFormState; errors: { [key: string]: string } }

/** Factory choice plus the ETA profile form for that factory: load, edit, save. */
export function useEtaProfileForm() {
  const { t } = useTranslation();
  const { can, profile: me, activeSite } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  // An Administrator is often not assigned to a factory, so the list comes from the factories screen
  // rather than from the account's own memberships.
  const sitesQuery = useQuery({ queryKey: ['sites'], queryFn: () => api<{ items: EtaSiteOption[] }>('/sites') });
  const sites = useMemo(
    () => sitesQuery.data?.items ?? me?.sites ?? [],
    [sitesQuery.data?.items, me?.sites],
  );
  const { state, setter } = useViewModelState<EtaProfileView>(() => ({
    siteId: activeSite !== 'ALL' ? activeSite : '', form: EMPTY_ETA_FORM, errors: {},
  }));
  const { siteId, form, errors } = state;
  const setSiteId = setter('siteId'); const setForm = setter('form'); const setErrors = setter('errors');

  const profile = useQuery({
    queryKey: ['eta-profile', siteId],
    queryFn: () => api<EtaProfile>(`/eta/profile?siteId=${siteId}`),
    enabled: can('etaSettings') && siteId.length > 0,
  });

  useEffect(() => {
    if (profile.data) setForm(etaFormFromProfile(profile.data));
  }, [profile.data, setForm]);

  // The first factory the account can reach is the one the screen opens on.
  useEffect(() => {
    if (siteId.length === 0 && sites.length > 0) setSiteId(sites[0]?.id ?? '');
  }, [siteId, sites, setSiteId]);

  const save = useMutation({
    mutationFn: () => api(`/eta/profile?siteId=${siteId}`, { method: 'PUT', body: etaProfilePayload(form) }),
    onSuccess: async () => {
      setErrors({});
      setForm((f) => ({ ...f, clientSecret: '' }));
      toast('success', t('eta.saved'));
      await queryClient.invalidateQueries({ queryKey: ['eta-profile', siteId] });
    },
    onError: (e) => {
      setErrors(fieldErrors(e));
      toast('error', apiError(e));
    },
  });

  return { can, sites, siteId, setSiteId, form, setForm, errors, profile, save };
}
