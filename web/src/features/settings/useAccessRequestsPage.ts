import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../design-system/components';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AccessRequestItem } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { accessGrantPayload, prefillAccessGrant } from './accessRequestGrant';
import { usePendingOutcomeNotice } from './usePendingChanges';

/** Access-request queue state: the list, the grant dialog draft, and approve/reject actions. */
export function useAccessRequestsPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const allowed = can('manageAccess') || can('manageUserRoles');
  const canRoles = can('manageUserRoles');
  const list = useQuery({ queryKey: ['access-requests'], queryFn: queries.accessRequests, enabled: allowed });
  const options = useQuery({ queryKey: ['access-request-options'], queryFn: queries.accessRequestOptions, enabled: allowed });
  const [dialog, setDialog] = useState<{ kind: 'edit' | 'reject' | 'confirm'; item: AccessRequestItem } | null>(null);
  const editing = dialog?.kind === 'edit' ? dialog.item : null;
  const rejecting = dialog?.kind === 'reject' ? dialog.item : null;
  const confirming = dialog?.kind === 'confirm' ? dialog.item : null;
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [typeCodes, setTypeCodes] = useState<string[]>([]);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [capabilityKeys, setCapabilityKeys] = useState<string[]>([]);
  const [note, setNote] = useState('');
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
    mutationFn: ({ id, action, body }: { id: string; action: 'approve' | 'reject'; body: unknown }) => api(`/access-requests/${id}/${action}`, { method: 'POST', body }),
    onSuccess: async (result) => { setDialog(null); if (!(await noticePending(result))) toast('success', t('settings.saved')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });

  const openEdit = (item: AccessRequestItem) => {
    if (act.isPending || !item.requester) return;
    const grant = prefillAccessGrant(item, canRoles);
    setDialog({ kind: 'edit', item });
    setRoleCodes(grant.roleCodes);
    setTypeCodes(grant.typeCodes);
    setSiteIds(grant.siteIds);
    setCapabilityKeys(grant.capabilityKeys);
    setNote('');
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
    roleCodes, typeCodes, siteIds, capabilityKeys, note, editSaveDisabled, setDialog, setNote,
    setRoleCodes, setTypeCodes, setSiteIds, setCapabilityKeys,
    openEdit, submitEdit, submitReject, confirmApprove,
  };
}
