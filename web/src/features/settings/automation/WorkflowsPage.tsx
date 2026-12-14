import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Input, QueryError, Select, SkeletonRows, Table, type Column, useToast } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import type { AutomationWorkflow } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import { AutomationTabs } from './AutomationTabs';
import './automation.css';

/**
 * Every automation this installation has, with the state it is in and the health of the account it
 * acts as. A workflow whose acting account can no longer do what the workflow does says so here,
 * before a run fails at two in the morning.
 */
export function WorkflowsPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const ar = i18n.language === 'ar';
  const allowed = can('admin.automations');

  const list = useQuery({ queryKey: ['automation-workflows'], queryFn: queries.automationWorkflows, enabled: allowed });
  const overview = useQuery({ queryKey: ['automation-overview'], queryFn: queries.automationOverview, enabled: allowed });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: allowed });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: allowed });
  const [form, setForm] = useState({ nameEn: '', nameAr: '', siteId: '', ownerUserId: '', actingUserId: '' });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
    await queryClient.invalidateQueries({ queryKey: ['automation-overview'] });
  };

  const create = useMutation({
    mutationFn: () =>
      queries.createAutomationWorkflow({
        nameEn: form.nameEn.trim(),
        nameAr: form.nameAr.trim(),
        siteId: form.siteId || null,
        ownerUserId: form.ownerUserId,
        actingUserId: form.actingUserId,
      }),
    onSuccess: async () => {
      setForm({ nameEn: '', nameAr: '', siteId: '', ownerUserId: '', actingUserId: '' });
      toast('success', t('settings.saved'));
      await refresh();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const publish = useMutation({
    mutationFn: (id: string) => queries.publishAutomationWorkflow(id),
    onSuccess: async () => { toast('success', t('automation.workflows.published')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const pause = useMutation({
    mutationFn: (id: string) => queries.pauseAutomationWorkflow(id),
    onSuccess: async () => { toast('success', t('automation.workflows.paused')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const resume = useMutation({
    mutationFn: (id: string) => queries.resumeAutomationWorkflow(id),
    onSuccess: async () => { toast('success', t('automation.workflows.resumed')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const archive = useMutation({
    mutationFn: (id: string) => queries.archiveAutomationWorkflow(id),
    onSuccess: async () => { toast('success', t('automation.workflows.archived')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });

  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (list.isLoading || overview.isLoading) return <SkeletonRows label={t('common.loading')} rows={6} />;
  if (list.isError || overview.isError) return <QueryError onRetry={() => { void list.refetch(); void overview.refetch(); }} />;

  const rows = list.data!.items;
  const siteName = (id: string | null) => (id === null ? t('automation.workflows.allFactories') : sites.data?.items.find((s) => s.id === id)?.[ar ? 'nameAr' : 'nameEn'] ?? id);
  const userName = (id: string) => {
    const found = users.data?.items.find((u) => u.id === id);
    return found?.fullName ?? id;
  };
  const nameOf = (w: AutomationWorkflow) => (ar ? w.nameAr : w.nameEn);
  const canCreate = form.nameEn.trim().length > 0 && form.nameAr.trim().length > 0 && form.ownerUserId !== '' && form.actingUserId !== '';

  const columns: Column<AutomationWorkflow>[] = [
    {
      key: 'name',
      header: t('automation.workflows.name'),
      render: (w) => (
        <button type="button" className="automation__link" onClick={() => navigate(`/settings/automation/workflows/${w.id}`)}>
          {nameOf(w)}
        </button>
      ),
    },
    {
      key: 'state',
      header: t('common.status'),
      render: (w) => (
        <Badge tone={w.status === 'live' ? 'success' : w.status === 'paused' ? 'warning' : 'neutral'}>{t(`automation.workflows.state.${w.status}`)}</Badge>
      ),
    },
    { key: 'version', header: t('automation.workflows.version'), render: (w) => (w.version ? String(w.version.versionNo) : t('automation.workflows.neverPublished')) },
    {
      key: 'trigger',
      header: t('automation.workflows.trigger'),
      render: (w) => (w.trigger ? t(`automation.triggerKind.${w.trigger.type}`, { defaultValue: w.trigger.type }) : '—'),
    },
    { key: 'factory', header: t('automation.workflows.factory'), render: (w) => siteName(w.siteId) },
    { key: 'acting', header: t('automation.workflows.actingAccount'), render: (w) => userName(w.actingUserId) },
    {
      key: 'runs',
      header: t('automation.workflows.runs24h'),
      render: (w) => (
        <span>
          {w.stats.runs24h}
          {w.stats.failed24h > 0 ? ` · ${t('automation.workflows.failedCount', { count: w.stats.failed24h })}` : ''}
        </span>
      ),
    },
    {
      key: 'health',
      header: t('automation.workflows.health'),
      render: (w) =>
        w.health.ok ? (
          <Badge tone="success">{t('automation.workflows.healthy')}</Badge>
        ) : (
          <span className="automation__warning" title={w.health.issues.map((i) => t(`errors.detail.${i.code}`, { defaultValue: i.code })).join(' ')}>
            {t(`errors.detail.${w.health.issues[0]!.code}`, { defaultValue: w.health.issues[0]!.code })}
          </span>
        ),
    },
    {
      key: 'act',
      header: '',
      render: (w) => (
        <span className="automation__actions">
          <Button size="sm" variant="ghost" onClick={() => navigate(`/settings/automation/workflows/${w.id}`)}>
            {t('automation.workflows.open')}
          </Button>
          {w.status === 'draft' ? (
            <Button size="sm" onClick={() => publish.mutate(w.id)} disabled={publish.isPending}>
              {t('automation.workflows.publish')}
            </Button>
          ) : null}
          {w.status === 'live' ? (
            <Button size="sm" variant="ghost" onClick={() => pause.mutate(w.id)} disabled={pause.isPending}>
              {t('automation.workflows.pause')}
            </Button>
          ) : null}
          {w.status === 'paused' ? (
            <Button size="sm" onClick={() => resume.mutate(w.id)} disabled={resume.isPending}>
              {t('automation.workflows.resume')}
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => archive.mutate(w.id)} disabled={archive.isPending}>
            {t('automation.workflows.archive')}
          </Button>
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader title={t('automation.workflows.title')} subtitle={t('automation.workflows.subtitle')} />
      <AutomationTabs active="workflows" />
      {rows.length === 0 ? (
        <EmptyState title={t('automation.workflows.empty')} body={t('automation.workflows.emptyBody')} />
      ) : (
        <>
          <div className="automation__counts">
            <span>{t('automation.workflows.overviewWorkflows', { count: overview.data!.workflows })}</span>
            <span>{t('automation.workflows.overviewLive', { count: overview.data!.live })}</span>
            <span>{t('automation.workflows.overviewRuns', { count: overview.data!.runs24h })}</span>
            <span>{t('automation.workflows.overviewDead', { count: overview.data!.deadSteps })}</span>
          </div>
          <Table columns={columns} rows={rows} rowKey={(w) => w.id} />
        </>
      )}

      <Card title={t('automation.workflows.new')}>
        <div className="automation__form">
          <Input label={t('automation.workflows.nameEn')} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
          <Input label={t('automation.workflows.nameAr')} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} />
          <Select label={t('automation.workflows.factory')} value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })}>
            <option value="">{t('automation.workflows.allFactories')}</option>
            {(sites.data?.items ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {ar ? s.nameAr : s.nameEn}
              </option>
            ))}
          </Select>
          <Select label={t('automation.workflows.owner')} value={form.ownerUserId} onChange={(e) => setForm({ ...form, ownerUserId: e.target.value })}>
            <option value="">—</option>
            {(users.data?.items ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName}
              </option>
            ))}
          </Select>
          <Select label={t('automation.workflows.actingAccount')} value={form.actingUserId} onChange={(e) => setForm({ ...form, actingUserId: e.target.value })}>
            <option value="">—</option>
            {(users.data?.items ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName}
              </option>
            ))}
          </Select>
          <Button onClick={() => create.mutate()} disabled={!canCreate || create.isPending}>
            {t('automation.workflows.create')}
          </Button>
        </div>
        <p className="automation__hint">{t('automation.workflows.actingHint')}</p>
      </Card>
    </>
  );
}
