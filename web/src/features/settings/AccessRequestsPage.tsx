import { EmptyState, QueryError, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { AccessRequestPageContent } from './AccessRequestPageContent';
import { useAccessRequestsPage } from './useAccessRequestsPage';

export function AccessRequestsPage() {
  const m = useAccessRequestsPage();
  const { t, list, options, act } = m;
  if (!m.allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (list.isLoading || options.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (list.isError || options.isError) return <QueryError onRetry={() => { void list.refetch(); void options.refetch(); }} />;

  return (
    <>
      <PageHeader title={t('req.title')} subtitle={t('req.subtitle')} />
      <AccessRequestPageContent
        items={list.data!.items}
        options={options.data!}
        canRoles={m.canRoles}
        pending={act.isPending}
        ar={m.ar}
        editing={m.editing}
        rejecting={m.rejecting}
        confirming={m.confirming}
        editSaveDisabled={m.editSaveDisabled}
        roleCodes={m.roleCodes}
        typeCodes={m.typeCodes}
        siteIds={m.siteIds}
        capabilityKeys={m.capabilityKeys}
        note={m.note}
        refusal={m.actError}
        t={t}
        onReject={(item) => { if (!act.isPending) { m.setDialog({ kind: 'reject', item }); m.setNote(''); m.clearActError(); } }}
        onEdit={m.openEdit}
        onApprove={(item) => { if (!act.isPending) m.setDialog({ kind: 'confirm', item }); }}
        onRoleCodes={m.setRoleCodes}
        onTypeCodes={m.setTypeCodes}
        onSiteIds={m.setSiteIds}
        onCapabilityKeys={m.setCapabilityKeys}
        onNote={m.setNote}
        onCloseEdit={() => { if (!act.isPending) m.setDialog(null); }}
        onSave={m.submitEdit}
        onCloseReject={() => { if (!act.isPending) m.setDialog(null); }}
        onCloseConfirm={() => { if (!act.isPending) m.setDialog(null); }}
        onConfirmApprove={m.confirmApprove}
        onConfirmReject={m.submitReject}
      />
    </>
  );
}
