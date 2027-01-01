import { useTranslation } from 'react-i18next';
import { EmptyState, QueryError, SkeletonRows } from '../../../../design-system/components';
import { useAuth } from '../../../../shared/auth/AuthContext';
import { useWorkflowActions, useWorkflowForm, useWorkflowPageData } from './useWorkflowPage';
import { WorkflowPageContent } from './WorkflowViews';
import '.././automation.css';

export function WorkflowsPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const allowed = can('admin.automations');
  const data = useWorkflowPageData(allowed);
  const [form, setForm] = useWorkflowForm();
  const actions = useWorkflowActions(form, setForm);

  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (data.list.isLoading || data.overview.isLoading) return <SkeletonRows label={t('common.loading')} rows={6} />;
  if (data.list.isError || data.overview.isError) return <QueryError onRetry={() => { void data.list.refetch(); void data.overview.refetch(); }} />;

  const changeForm = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }));
  return <WorkflowPageContent
    rows={data.list.data!.items}
    overview={data.overview.data!}
    sites={data.sites.data?.items ?? []}
    users={data.users.data?.items ?? []}
    arabic={i18n.language === 'ar'}
    form={form}
    canCreate={form.nameEn.trim().length > 0 && form.nameAr.trim().length > 0 && Boolean(form.ownerUserId && form.actingUserId)}
    createPending={actions.create.isPending}
    createFields={actions.createFields}
    pending={{ publish: actions.publish.isPending, pause: actions.pause.isPending, resume: actions.resume.isPending, archive: actions.archive.isPending }}
    onFormChange={changeForm}
    onCreate={() => actions.create.mutate()}
    onPublish={(id) => actions.publish.mutate(id)}
    onPause={(id) => actions.pause.mutate(id)}
    onResume={(id) => actions.resume.mutate(id)}
    onArchive={(id) => actions.archive.mutate(id)}
  />;
}
