import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import { isPendingAccessRequest } from './accessRequestGrant';

/**
 * One draft DTO for the whole card: whether the form is open, which
 * confirmation is showing, and the ask itself, so the fields can never
 * drift into a half-reset state.
 */
interface RequestAccessDraft {
  open: boolean;
  confirming: 'send' | 'cancel' | null;
  reason: string;
  roleCodes: string[];
  typeCodes: string[];
  siteIds: string[];
  capabilityKeys: string[];
  /** The sentences for the parts of the ask the server refused, keyed by the field it named. */
  submitError: { [field: string]: string } | null;
}
const EMPTY_DRAFT: RequestAccessDraft = {
  open: false, confirming: null, reason: '', roleCodes: [], typeCodes: [], siteIds: [], capabilityKeys: [], submitError: null,
};

export function useRequestAccessCard() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const mine = useQuery({ queryKey: ['access-requests-mine'], queryFn: queries.myAccessRequests });
  const options = useQuery({ queryKey: ['access-request-options'], queryFn: queries.accessRequestOptions });
  const { state: draft, patch, setter } = useViewModelState<RequestAccessDraft>(() => ({
    ...EMPTY_DRAFT, roleCodes: [], typeCodes: [], siteIds: [], capabilityKeys: [],
  }));
  const { open, reason, roleCodes, typeCodes, siteIds, capabilityKeys, submitError } = draft;
  const setOpen = setter('open');
  const confirmingSend = draft.confirming === 'send';
  const confirmingCancel = draft.confirming === 'cancel';
  const setConfirmingSend = (value: boolean) => patch({ confirming: value ? 'send' : null });
  const setConfirmingCancel = (value: boolean) => patch({ confirming: value ? 'cancel' : null });
  const setReasonField = setter('reason');
  const setRoleCodesField = setter('roleCodes');
  const setTypeCodesField = setter('typeCodes');
  const setSiteIdsField = setter('siteIds');
  const setCapabilityKeysField = setter('capabilityKeys');
  // Editing the ask spends the old refusal: it no longer describes what is on screen.
  const clearRefusal = () => patch({ submitError: null });
  const setReason = (value: string) => { setReasonField(value); clearRefusal(); };
  const setRoleCodes = (value: string[]) => { setRoleCodesField(value); clearRefusal(); };
  const setTypeCodes = (value: string[]) => { setTypeCodesField(value); clearRefusal(); };
  const setSiteIds = (value: string[]) => { setSiteIdsField(value); clearRefusal(); };
  const setCapabilityKeys = (value: string[]) => { setCapabilityKeysField(value); clearRefusal(); };
  const refresh = async () => {
    try {
      await queryClient.invalidateQueries({ queryKey: ['access-requests-mine'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
    } catch (error) {
      toast('error', apiError(error));
    }
  };
  const submit = useMutation({
    mutationFn: () => queries.createAccessRequest({
      reason: reason.trim(), roleCodes, typeCodes, siteIds, capabilityKeys,
    }),
    onSuccess: async () => {
      patch({ ...EMPTY_DRAFT, roleCodes: [], typeCodes: [], siteIds: [], capabilityKeys: [] });
      toast('success', t('req.sent')); await refresh();
    },
    onError: (error) => {
      // The refused part of the ask keeps its own sentence; the banner says nothing was sent.
      patch({ submitError: fieldErrors(error) });
      toast('error', apiError(error));
    },
  });
  const cancel = useMutation({
    mutationFn: (id: string) => queries.cancelAccessRequest(id),
    onSuccess: async () => { setConfirmingCancel(false); toast('success', t('req.cancelled')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });
  const items = mine.data?.items ?? [];
  const pendingReq = items.find(isPendingAccessRequest);
  const history = items.filter((item) => item.status !== 'pending');
  const chosen = roleCodes.length + typeCodes.length + siteIds.length + capabilityKeys.length;
  const createNeedsType = capabilityKeys.includes('documents.create') && typeCodes.length === 0;
  const requestSend = () => {
    if (submit.isPending || reason.trim().length < 3 || chosen === 0 || createNeedsType) return;
    setConfirmingSend(true);
  };
  const confirmSend = () => {
    if (submit.isPending) return;
    submit.mutate();
  };
  const requestCancel = () => {
    if (!cancel.isPending) setConfirmingCancel(true);
  };
  const confirmCancel = () => {
    if (cancel.isPending || !pendingReq) return;
    cancel.mutate(pendingReq.id);
  };
  const closeDialog = () => {
    if (submit.isPending) return;
    setConfirmingSend(false);
    setOpen(false);
  };
  return {
    t, ar: i18n.language === 'ar', profile, open, setOpen, reason, setReason,
    roleCodes, setRoleCodes, typeCodes, setTypeCodes, siteIds, setSiteIds,
    capabilityKeys, setCapabilityKeys, submitError, mine, options, submit, cancel,
    pendingReq, history, chosen, createNeedsType,
    confirmingSend, setConfirmingSend, confirmingCancel, setConfirmingCancel,
    requestSend, confirmSend, requestCancel, confirmCancel, closeDialog,
  };
}
