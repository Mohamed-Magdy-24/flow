import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, SingleNameInput, Select, Table, type Column } from '../../../../design-system/components';
import { PageHeader } from '../../../../layout/PageHeader';
import { queries } from '../../../../shared/api/queries';
import { WorkflowStatus, type AutomationWorkflow } from '../../../../shared/api/types';
import { AutomationTabs } from '../AutomationTabs';

export type WorkflowForm = { nameEn: string; nameAr: string; siteId: string; ownerUserId: string; actingUserId: string };
type Site = Awaited<ReturnType<typeof queries.sites>>['items'][number];
type User = Awaited<ReturnType<typeof queries.users>>['items'][number];

type WorkflowTableProps = {
  rows: AutomationWorkflow[];
  sites: Site[];
  users: User[];
  arabic: boolean;
  pending: { publish: boolean; pause: boolean; resume: boolean; archive: boolean };
  onPublish: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onArchive: (id: string) => void;
};

function useWorkflowColumns({ sites, users, arabic, pending, onPublish, onPause, onResume, onArchive }: WorkflowTableProps): Column<AutomationWorkflow>[] {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const siteName = (id: string | null) => id === null ? t('automation.workflows.allFactories') : sites.find((site) => site.id === id)?.[arabic ? 'nameAr' : 'nameEn'] ?? id;
  const userName = (id: string) => users.find((user) => user.id === id)?.fullName ?? id;
  const nameOf = (workflow: AutomationWorkflow) => arabic ? workflow.nameAr : workflow.nameEn;
  const open = (id: string) => navigate(`/settings/automation/workflows/${id}`);
  return [
    { key: 'name', header: t('automation.workflows.name'), render: (w) => <button type="button" className="automation__link" onClick={() => open(w.id)}>{nameOf(w)}</button> },
    { key: 'state', header: t('common.status'), render: (w) => <Badge tone={w.status === WorkflowStatus.Live ? 'success' : w.status === WorkflowStatus.Paused ? 'warning' : 'neutral'}>{t(`automation.workflows.state.${w.status}`)}</Badge> },
    { key: 'version', header: t('automation.workflows.version'), render: (w) => w.version ? String(w.version.versionNo) : t('automation.workflows.neverPublished') },
    { key: 'trigger', header: t('automation.workflows.trigger'), render: (w) => w.trigger ? t(`automation.triggerKind.${w.trigger.type}`, { defaultValue: w.trigger.type }) : '—' },
    { key: 'factory', header: t('automation.workflows.factory'), render: (w) => siteName(w.siteId) },
    { key: 'acting', header: t('automation.workflows.actingAccount'), render: (w) => userName(w.actingUserId) },
    { key: 'runs', header: t('automation.workflows.runs24h'), render: (w) => <span>{w.stats.runs24h}{w.stats.failed24h > 0 ? ` · ${t('automation.workflows.failedCount', { count: w.stats.failed24h })}` : ''}</span> },
    { key: 'health', header: t('automation.workflows.health'), render: (w) => w.health.ok ? <Badge tone="success">{t('automation.workflows.healthy')}</Badge> : <span className="automation__warning" title={w.health.issues.map((i) => t(`errors.detail.${i.code}`, { defaultValue: i.code })).join(' ')}>{t(`errors.detail.${w.health.issues[0]!.code}`, { defaultValue: w.health.issues[0]!.code })}</span> },
    { key: 'act', header: '', render: (w) => <span className="automation__actions">
      <Button size="sm" variant="ghost" onClick={() => open(w.id)}>{t('automation.workflows.open')}</Button>
      {w.status === WorkflowStatus.Draft && <Button size="sm" onClick={() => onPublish(w.id)} disabled={pending.publish}>{t('automation.workflows.publish')}</Button>}
      {w.status === WorkflowStatus.Live && <Button size="sm" variant="ghost" onClick={() => onPause(w.id)} disabled={pending.pause}>{t('automation.workflows.pause')}</Button>}
      {w.status === WorkflowStatus.Paused && <Button size="sm" onClick={() => onResume(w.id)} disabled={pending.resume}>{t('automation.workflows.resume')}</Button>}
      <Button size="sm" variant="ghost" onClick={() => onArchive(w.id)} disabled={pending.archive}>{t('automation.workflows.archive')}</Button>
    </span> },
  ];
}

export function WorkflowTable(props: WorkflowTableProps) {
  return <Table columns={useWorkflowColumns(props)} rows={props.rows} rowKey={(workflow) => workflow.id} />;
}

type WorkflowCreateFormProps = {
  form: WorkflowForm;
  sites: Site[];
  users: User[];
  arabic: boolean;
  canCreate: boolean;
  pending: boolean;
  /** The refusal's reasons, under the field each one belongs to. */
  createFields: {[key: string]: string};
  onChange: (field: keyof WorkflowForm, value: string) => void;
  onCreate: () => void;
};

export function WorkflowCreateForm({ form, sites, users, arabic, canCreate, pending, createFields, onChange, onCreate }: WorkflowCreateFormProps) {
  const { t } = useTranslation();
  return <Card title={t('automation.workflows.new')}>
    <div className="automation__form">
      <SingleNameInput label={t('common.name')} value={form} required error={createFields.nameEn ?? createFields.nameAr} onChange={(next) => { onChange('nameEn', next.nameEn); onChange('nameAr', next.nameAr); }} />
      <Select label={t('automation.workflows.factory')} optional value={form.siteId} error={createFields.siteId} onChange={(e) => onChange('siteId', e.target.value)}>
        <option value="">{t('automation.workflows.allFactories')}</option>
        {sites.map((site) => <option key={site.id} value={site.id}>{arabic ? site.nameAr : site.nameEn}</option>)}
      </Select>
      <Select label={t('automation.workflows.owner')} required value={form.ownerUserId} onChange={(e) => onChange('ownerUserId', e.target.value)}>
        <option value="">—</option>
        {users.map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
      </Select>
      <Select label={t('automation.workflows.actingAccount')} required value={form.actingUserId} onChange={(e) => onChange('actingUserId', e.target.value)}>
        <option value="">—</option>
        {users.map((user) => <option key={user.id} value={user.id}>{user.fullName}</option>)}
      </Select>
      <Button onClick={onCreate} disabled={!canCreate || pending}>{t('automation.workflows.create')}</Button>
    </div>
    <p className="automation__hint">{t('automation.workflows.actingHint')}</p>
  </Card>;
}

type WorkflowPageContentProps = WorkflowTableProps & {
  overview: Awaited<ReturnType<typeof queries.automationOverview>>;
  form: WorkflowForm;
  canCreate: boolean;
  createPending: boolean;
  createFields: {[key: string]: string};
  onFormChange: (field: keyof WorkflowForm, value: string) => void;
  onCreate: () => void;
};

export function WorkflowPageContent({ rows, sites, users, arabic, pending, onPublish, onPause, onResume, onArchive, overview, form, canCreate, createPending, createFields, onFormChange, onCreate }: WorkflowPageContentProps) {
  const { t } = useTranslation();
  return <>
    <PageHeader title={t('automation.workflows.title')} subtitle={t('automation.workflows.subtitle')} />
    <AutomationTabs active="workflows" />
    {rows.length === 0 ? <EmptyState title={t('automation.workflows.empty')} body={t('automation.workflows.emptyBody')} /> : <>
      <div className="automation__counts">
        <span>{t('automation.workflows.overviewWorkflows', { count: overview.workflows })}</span>
        <span>{t('automation.workflows.overviewLive', { count: overview.live })}</span>
        <span>{t('automation.workflows.overviewRuns', { count: overview.runs24h })}</span>
        <span>{t('automation.workflows.overviewDead', { count: overview.deadSteps })}</span>
      </div>
      <WorkflowTable rows={rows} sites={sites} users={users} arabic={arabic} pending={pending} onPublish={onPublish} onPause={onPause} onResume={onResume} onArchive={onArchive} />
    </>}
    <WorkflowCreateForm form={form} sites={sites} users={users} arabic={arabic} canCreate={canCreate} pending={createPending} createFields={createFields} onChange={onFormChange} onCreate={onCreate} />
  </>;
}
