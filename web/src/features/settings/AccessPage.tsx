import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { EmptyState, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { AccessUser } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { AccessPageContent } from './AccessPageContent';
import { AccessRulesSection } from './access-rules/AccessRulesSection';
import { usePendingOutcomeNotice } from './usePendingChanges';

/**
 * The page for the two approval roles that hold the rules capability but not account access: the
 * rule editor and the why panel, with no account list behind them.
 */
function RulesOnlyAccessPage() {
  const { t } = useTranslation();
  return (<>
    <PageHeader title={t('access.title')} subtitle={t('access.subtitle')} />
    <AccessRulesSection />
  </>);
}

interface AccessPageView {
  editing: AccessUser | null; refusal: string | null; typeCodes: string[];
  siteIds: string[]; roleCodes: string[]; departmentId: string;
}

export function AccessPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const allowed = can('manageAccess');
  // The rule editor and the why panel live here now, so the page also opens for the two
  // approval roles that hold the rules capability without the account-access one.
  const mayRules = can('rulesView') || can('rulesManage');
  const canRoles = can('manageDocuments');
  const users = useQuery({ queryKey: ['access-users'], queryFn: queries.accessUsers, enabled: allowed });
  const options = useQuery({ queryKey: ['access-options'], queryFn: queries.accessOptions, enabled: allowed });
  const { state, setter } = useViewModelState<AccessPageView>(() => ({
    editing: null, refusal: null, typeCodes: [], siteIds: [], roleCodes: [], departmentId: '',
  }));
  const { editing, refusal, typeCodes, siteIds, roleCodes, departmentId } = state;
  const setEditing = setter('editing'); const setRefusal = setter('refusal');
  const setTypeCodes = setter('typeCodes'); const setSiteIds = setter('siteIds');
  const setRoleCodes = setter('roleCodes'); const setDepartmentId = setter('departmentId');
  const ar = i18n.language === 'ar';
  const open = (user: AccessUser) => {
    setEditing(user);
    setTypeCodes(user.typeCodes);
    setSiteIds(user.siteIds);
    setRoleCodes(user.roleCodes);
    setDepartmentId(user.departmentId ?? '');
  };
  const noticePending = usePendingOutcomeNotice();
  const save = useMutation({
    mutationFn: () => queries.setAccessUser(editing!.id, { typeCodes, siteIds, departmentId: departmentId || null, ...(canRoles ? { roleCodes } : {}) }),
    onSuccess: async (result) => {
      setEditing(null);
      if (!(await noticePending(result))) toast('success', t('access.saved'));
      await queryClient.invalidateQueries({ queryKey: ['access-users'] });
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error) => {
      const message = apiError(error);
      setRefusal(message);
      toast('error', message);
    },
  });
  if (!allowed && !mayRules) return <EmptyState title={t('settings.noAccess')} />;
  if (allowed && (users.isLoading || options.isLoading)) return <SkeletonRows label={t('common.loading')} />;
  if (allowed && (users.isError || options.isError)) return <QueryError onRetry={() => { void users.refetch(); void options.refetch(); }} />;
  if (!allowed) return <RulesOnlyAccessPage />;
  const opt = options.data!;
  const roleDetails = profile?.catalog?.roleDetails ?? [];

  return (
    <>
      <PageHeader title={t('access.title')} subtitle={t('access.subtitle')} />
      <AccessPageContent
        users={users.data!.items}
        options={opt}
        roleDetails={roleDetails}
        editing={editing}
        refusal={refusal}
        canRoles={canRoles}
        pending={save.isPending}
        typeCodes={typeCodes}
        siteIds={siteIds}
        roleCodes={roleCodes}
        departmentId={departmentId}
        ar={ar}
        t={t}
        onEdit={open}
        onTypeCodes={setTypeCodes}
        onSiteIds={setSiteIds}
        onRoleCodes={setRoleCodes}
        onDepartmentId={setDepartmentId}
        onClose={() => setEditing(null)}
        onSave={() => save.mutate()}
      />
    </>
  );
}
