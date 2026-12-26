import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';

export function useRequestAccessCard() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const mine = useQuery({ queryKey: ['access-requests-mine'], queryFn: queries.myAccessRequests });
  const options = useQuery({ queryKey: ['access-request-options'], queryFn: queries.accessRequestOptions });
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [typeCodes, setTypeCodes] = useState<string[]>([]);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [capabilityKeys, setCapabilityKeys] = useState<string[]>([]);
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['access-requests-mine'] });
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  };
  const submit = useMutation({
    mutationFn: () => api('/access-requests', { method: 'POST', body: {
      reason: reason.trim(), roleCodes, typeCodes, siteIds, capabilityKeys,
    } }),
    onSuccess: async () => {
      setOpen(false); setReason(''); setRoleCodes([]); setTypeCodes([]); setSiteIds([]); setCapabilityKeys([]);
      toast('success', t('req.sent')); await refresh();
    },
    onError: (error) => toast('error', apiError(error)),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api(`/access-requests/${id}/cancel`, { method: 'POST' }),
    onSuccess: async () => { toast('success', t('req.cancelled')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const items = mine.data?.items ?? [];
  const pendingReq = items.find((item) => item.status === 'pending');
  const history = items.filter((item) => item.status !== 'pending');
  const chosen = roleCodes.length + typeCodes.length + siteIds.length + capabilityKeys.length;
  const createNeedsType = capabilityKeys.includes('documents.create') && typeCodes.length === 0;
  return {
    t, ar: i18n.language === 'ar', profile, open, setOpen, reason, setReason,
    roleCodes, setRoleCodes, typeCodes, setTypeCodes, siteIds, setSiteIds,
    capabilityKeys, setCapabilityKeys, mine, options, submit, cancel,
    pendingReq, history, chosen, createNeedsType,
  };
}
