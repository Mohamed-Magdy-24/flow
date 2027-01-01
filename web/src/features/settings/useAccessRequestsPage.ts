import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import type { AccessRequestItem } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../shared/hooks/useApiError';
import { accessGrantPayload, prefillAccessGrant } from './accessRequestGrant';
import { usePendingOutcomeNotice } from './usePendingChanges';

interface AccessRequestsView {
  dialog: { kind: 'edit' | 'reject' | 'confirm'; item: AccessRequestItem } | null;
  roleCodes: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[]; note: string;
  /** The sentences for the parts of the grant the server refused, keyed by the field it named. */
  actError: { [field: string]: string } | null;
}
const INITIAL_ACCESS_REQUESTS: AccessRequestsView = {
  dialog: null, roleCodes: [], typeCodes: [], siteIds: [], capabilityKeys: [], note: '', actError: null,
};

/** Access-request queue state: the list, the grant dialog draft, and approve/reject actions. */
export function useAccessRequestsPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const allowed = can('manageAccess') || can('manageUserRoles');
  const canRoles = can('manageUserRoles');
  const list = useQuery({ queryKey: ['access-requests'], queryFn: queries.accessRequests, enabled: allowed });
  const options = useQuery({ queryKey: ['access-request-options'], queryFn: queries.accessRequestOptions, enabled: allowed });
  const { state, patch, setter } = useViewModelState<AccessRequestsView>(() => ({ ...INITIAL_ACCESS_REQUESTS, roleCodes: [], typeCodes: [], siteIds: [], capabilityKeys: [] }));
  const { dialog, roleCodes, typeCodes, siteIds, capabilityKeys, note, actError } = state;
  const setActError = setter('actError');
  const setDialog = setter('dialog'); const setRoleCodes = setter('roleCodes');
  const setTypeCodes = setter('typeCodes'); const setSiteIds = setter('siteIds');
  const setCapabilityKeys = setter('capabilityKeys'); const setNote = setter('note');
  const editing = dialog?.kind === 'edit' ? dialog.item : null;
  const rejecting = dialog?.kind === 'reject' ? dialog.item : null;
  const confirming = dialog?.kind === 'confirm' ? dialog.item : null;
  const refresh = async () => {
    try {
      for (const key of ['access-requests', 'access-users', 'users']) {
        await queryClient.invalidateQueries({ queryKey: [key] });
      }
    } catch (error) {
      toast('error', apiError(error));
    }
  };
  const noticePending = usePendingOutcomeNotice();
  const act = useMutation({
    mutationFn: ({ id, action, body }: { id: string; action: 'approve' | 'reject'; body: unknown }) => queries.decideAccessRequest(id, action, body),
    onSuccess: async (result) => { setDialog(null); setActError(null); if (!(await noticePending(result))) toast('success', t('settings.saved')); await refresh(); },
    onError: (error) => {
      // The refused part of the grant keeps its own sentence; the banner says nothing was granted.
      setActError(fieldErrors(error));
      toast('error', apiError(error));
    },
  });

  const openEdit = (item: AccessRequestItem) => {
    if (act.isPending || !item.requester) return;
    const grant = prefillAccessGrant(item, canRoles);
    patch({
      dialog: { kind: 'edit', item }, roleCodes: grant.roleCodes, typeCodes: grant.typeCodes,
      siteIds: grant.siteIds, capabilityKeys: grant.capabilityKeys, note: '', actError: null,
    });
  };
  const submitEdit = () => {
    if (act.isPending || !editing) return;
    const grant = { roleCodes, typeCodes, siteIds, capabilityKeys };
    const body = accessGrantPayload(grant, editing.requester?.roleCodes ?? [], note);
    if (!body) { toast('error', t('req.nothingChosen')); return; }
    act.mutate({ id: editing.id, action: 'approve', body });
  };
  const submitReject = () => {
    if (act.isPending || !rejecting) return;
    act.mutate({ id: rejecting.id, action: 'reject', body: note.trim() ? { note: note.trim() } : {} });
  };
  const confirmApprove = () => {
    if (act.isPending || !confirming) return;
    act.mutate({ id: confirming.id, action: 'approve', body: {} });
  };
  const editSaveDisabled = editing
    ? accessGrantPayload({ roleCodes, typeCodes, siteIds, capabilityKeys }, editing.requester?.roleCodes ?? [], note) === null
    : false;

  return {
    t, ar, allowed, canRoles, list, options, act, editing, rejecting, confirming,
    roleCodes, typeCodes, siteIds, capabilityKeys, note, actError, editSaveDisabled, setDialog, setNote,
    clearActError: () => setActError(null),
    setRoleCodes, setTypeCodes, setSiteIds, setCapabilityKeys,
    openEdit, submitEdit, submitReject, confirmApprove,
  };
}
