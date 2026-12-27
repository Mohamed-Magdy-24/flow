import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { PaperGrant, PaperPermissionPerson } from '../../shared/api/types';
import { useApiError } from '../../shared/hooks/useApiError';
import { PaperPermissionsEditor, PaperPermissionsTable } from './PaperPermissionsView';
import { usePendingOutcomeNotice } from './usePendingChanges';
import './PaperPermissionsPage.css';

const keyOf = (permission: string, siteId: string, counterpartSiteId: string | null) => `${permission}|${siteId}|${counterpartSiteId ?? ''}`;

interface PaperPermissionsView { editing: PaperPermissionPerson | null; grants: PaperGrant[] }

export function PaperPermissionsPage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const overview = useQuery({ queryKey: ['paper-permissions'], queryFn: queries.paperPermissions });
  const { state, patch, setter } = useViewModelState<PaperPermissionsView>(() => ({ editing: null, grants: [] }));
  const { editing, grants } = state;
  const setEditing = setter('editing'); const setGrants = setter('grants');
  const ar = i18n.language === 'ar';
  const open = (user: PaperPermissionPerson) => {
    patch({
      editing: user,
      grants: user.grants.map(({ permission, siteId, counterpartSiteId }) => ({ permission, siteId, counterpartSiteId })),
    });
  };
  const has = (permission: string, siteId: string, counterpartSiteId: string | null = null) =>
    grants.some((grant) => keyOf(grant.permission, grant.siteId, grant.counterpartSiteId) === keyOf(permission, siteId, counterpartSiteId));
  const toggle = (permission: string, siteId: string, counterpartSiteId: string | null = null) =>
    setGrants((current) => has(permission, siteId, counterpartSiteId)
      ? current.filter((grant) => keyOf(grant.permission, grant.siteId, grant.counterpartSiteId) !== keyOf(permission, siteId, counterpartSiteId))
      : [...current, { permission, siteId, counterpartSiteId }]);
  const noticePending = usePendingOutcomeNotice();
  const save = useMutation({
    mutationFn: () => queries.setPaperPermissions(editing!.id, grants),
    onSuccess: async (result) => {
      setEditing(null);
      if (!(await noticePending(result))) toast('success', t('paper.saved'));
      await queryClient.invalidateQueries({ queryKey: ['paper-permissions'] });
    },
    onError: (error) => toast('error', apiError(error)),
  });
  if (overview.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (overview.isError) return <QueryError onRetry={() => { void overview.refetch(); }} />;
  const data = overview.data!;
  const siteCode = (id: string) => data.sites.find((site) => site.id === id)?.code ?? '?';
  const siteName = (id: string) => {
    const site = data.sites.find((item) => item.id === id);
    return site ? (ar ? site.nameAr : site.nameEn) : '';
  };
  const kindLabel = (code: string) => t(`paper.kind.${code}`, { defaultValue: code });
  const summary = (user: PaperPermissionPerson) => user.grants.length === 0
    ? t('paper.none')
    : [...new Set(user.grants.map((grant) => siteCode(grant.siteId)))]
      .map((code) => `${code}: ${user.grants.filter((grant) => siteCode(grant.siteId) === code).map((grant) => (grant.counterpartSiteCode ? `${kindLabel(grant.permission)}→${grant.counterpartSiteCode}` : kindLabel(grant.permission))).join(', ')}`)
      .join(' · ');
  const siteKinds = data.kinds.filter((kind) => kind.direction === 'site');
  const routeKinds = data.kinds.filter((kind) => kind.direction === 'route');
  const factories = editing ? data.sites.filter((site) => editing.siteIds.includes(site.id)) : [];

  return (
    <>
      <PageHeader title={t('paper.title')} subtitle={t('paper.subtitle')} />
      <PaperPermissionsTable users={data.users} siteCode={siteCode} summary={summary} t={t} onEdit={open} />
      {editing && <PaperPermissionsEditor
        editing={editing}
        factories={factories}
        siteKinds={siteKinds}
        routeKinds={routeKinds}
        has={has}
        toggle={toggle}
        siteName={siteName}
        kindLabel={kindLabel}
        t={t}
        pending={save.isPending}
        onClose={() => setEditing(null)}
        onSave={() => save.mutate()}
      />}
    </>
  );
}
