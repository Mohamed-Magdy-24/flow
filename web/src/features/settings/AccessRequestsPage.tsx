import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { AccessRequestItem } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { AccessRequestPageContent } from './AccessRequestPageContent';

export function AccessRequestsPage() {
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
  const [editing, setEditing] = useState<AccessRequestItem | null>(null);
  const [rejecting, setRejecting] = useState<AccessRequestItem | null>(null);
  const [roleCodes, setRoleCodes] = useState<string[]>([]);
  const [typeCodes, setTypeCodes] = useState<string[]>([]);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [capabilityKeys, setCapabilityKeys] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['access-requests'] });
    await queryClient.invalidateQueries({ queryKey: ['access-users'] });
    await queryClient.invalidateQueries({ queryKey: ['users'] });
  };
  const act = useMutation({
    mutationFn: ({ id, action, body }: { id: string; action: 'approve' | 'reject'; body: unknown }) => api(`/access-requests/${id}/${action}`, { method: 'POST', body }),
    onSuccess: async () => { setEditing(null); setRejecting(null); toast('success', t('settings.saved')); await refresh(); },
    onError: (error) => toast('error', apiError(error)),
  });
  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (list.isLoading || options.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (list.isError || options.isError) return <QueryError onRetry={() => { void list.refetch(); void options.refetch(); }} />;

  const openEdit = (item: AccessRequestItem) => {
    const current = item.requester!;
    setEditing(item);
    setRoleCodes([...new Set([...current.roleCodes, ...item.roleCodes])]);
    setTypeCodes([...new Set([...current.typeCodes, ...item.typeCodes])]);
    setSiteIds([...new Set([...current.siteIds, ...item.siteIds])]);
    setCapabilityKeys(item.capabilityKeys);
    setNote('');
  };
  const submitEdit = () => act.mutate({ id: editing!.id, action: 'approve', body: { roleCodes, typeCodes, siteIds, capabilityKeys, ...(note.trim() ? { note: note.trim() } : {}) } });
  const submitReject = () => act.mutate({ id: rejecting!.id, action: 'reject', body: note.trim() ? { note: note.trim() } : {} });

  return (
    <>
      <PageHeader title={t('req.title')} subtitle={t('req.subtitle')} />
      <AccessRequestPageContent
        items={list.data!.items}
        options={options.data!}
        canRoles={canRoles}
        pending={act.isPending}
        ar={ar}
        editing={editing}
        rejecting={rejecting}
        roleCodes={roleCodes}
        typeCodes={typeCodes}
        siteIds={siteIds}
        capabilityKeys={capabilityKeys}
        note={note}
        t={t}
        onReject={(item) => { setRejecting(item); setNote(''); }}
        onEdit={openEdit}
        onApprove={(item) => act.mutate({ id: item.id, action: 'approve', body: {} })}
        onRoleCodes={setRoleCodes}
        onTypeCodes={setTypeCodes}
        onSiteIds={setSiteIds}
        onCapabilityKeys={setCapabilityKeys}
        onNote={setNote}
        onCloseEdit={() => setEditing(null)}
        onSave={submitEdit}
        onCloseReject={() => setRejecting(null)}
        onConfirmReject={submitReject}
      />
    </>
  );
}
