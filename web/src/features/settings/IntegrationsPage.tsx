import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Select, SkeletonRows, Table, useToast, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { Integration, IntegrationCall, IntegrationDetail } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';

/**
 * Integrations are configuration: the endpoints an external system is called at, the token it calls
 * Flow with, and the mapping that says what its payload becomes. The log under them is every call in
 * both directions, with the real error, and a dead call can be replayed from here.
 */
export function IntegrationsPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';

  const list = useQuery({ queryKey: ['integrations'], queryFn: queries.integrations, enabled: can('admin.integrations') });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = useQuery({
    queryKey: ['integration', selectedId],
    queryFn: () => queries.integration(selectedId!),
    enabled: Boolean(selectedId),
  });
  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '' });
  const [endpoint, setEndpoint] = useState({ url: '', method: 'POST', bodyTemplate: '', timeoutMs: '10000', secret: '', cycleNodeId: '' });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: queries.adminCycles, enabled: can('admin.integrations') });
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [filter, setFilter] = useState({ direction: '', state: '' });
  const log = useQuery({
    queryKey: ['integration-calls', filter.direction, filter.state],
    queryFn: () => queries.integrationCalls({ direction: filter.direction || undefined, state: filter.state || undefined }),
    enabled: can('admin.integrations'),
  });

  const create = useMutation({
    mutationFn: () => queries.createIntegration({ code: form.code.trim().toUpperCase(), nameEn: form.nameEn, nameAr: form.nameAr, enabled: true }),
    onSuccess: async (r) => { setForm({ code: '', nameEn: '', nameAr: '' }); setSelectedId(r.id); toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['integrations'] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const addEndpoint = useMutation({
    mutationFn: () =>
      queries.addIntegrationEndpoint(selectedId!, {
        direction: 'outbound',
        url: endpoint.url,
        method: endpoint.method as 'POST',
        headers: {},
        bodyTemplate: endpoint.bodyTemplate || null,
        timeoutMs: Number(endpoint.timeoutMs) || 10_000,
        secret: endpoint.secret || null,
        cycleNodeId: endpoint.cycleNodeId || null,
      }),
    onSuccess: async () => { setEndpoint({ url: '', method: 'POST', bodyTemplate: '', timeoutMs: '10000', secret: '', cycleNodeId: '' }); toast('success', t('settings.saved')); await queryClient.invalidateQueries({ queryKey: ['integration', selectedId] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const issueToken = useMutation({
    mutationFn: () => queries.issueIntegrationToken(selectedId!, { label: `${i18n.language}-${Date.now()}` }),
    onSuccess: async (r) => { setIssuedToken(r.token); await queryClient.invalidateQueries({ queryKey: ['integration', selectedId] }); },
    onError: (e) => toast('error', apiError(e)),
  });
  const replay = useMutation({
    mutationFn: (id: string) => queries.replayIntegrationCall(id),
    onSuccess: async () => { toast('success', t('integrations.replayed')); await queryClient.invalidateQueries({ queryKey: ['integration-calls'] }); },
    onError: (e) => toast('error', apiError(e)),
  });

  if (!can('admin.integrations')) return <EmptyState title={t('settings.noAccess')} />;
  if (list.isLoading || log.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (list.isError || log.isError) return <EmptyState tone="error" title={t('errors.unknown')} />;

  const rows = list.data!.items;
  const detailData = detail.data as IntegrationDetail | undefined;
  const callColumns: Column<IntegrationCall>[] = [
    { key: 'when', header: t('integrations.when'), render: (c) => new Date(c.createdAt).toLocaleString(ar ? 'ar-EG' : 'en-GB') },
    { key: 'direction', header: t('integrations.direction'), render: (c) => <Badge tone={c.direction === 'inbound' ? 'info' : 'neutral'}>{t(`integrations.directionKind.${c.direction}`)}</Badge> },
    { key: 'event', header: t('integrations.event'), render: (c) => (c.event ? t(`integrations.eventKind.${c.event}`, { defaultValue: c.event }) : '—') },
    { key: 'endpoint', header: t('integrations.endpoint'), render: (c) => <span dir="ltr">{c.endpointUrl ?? '—'}</span> },
    { key: 'state', header: t('common.status'), render: (c) => <Badge tone={c.state === 'delivered' ? 'success' : c.state === 'dead' ? 'danger' : 'warning'}>{t(`integrations.stateKind.${c.state}`)}</Badge> },
    { key: 'attempt', header: t('integrations.attempt'), render: (c) => String(c.attempt) },
    { key: 'latency', header: t('integrations.latency'), render: (c) => (c.latencyMs === null ? '—' : `${c.latencyMs} ms`) },
    { key: 'error', header: t('integrations.error'), render: (c) => (c.error ? <span title={c.error}>{c.error.slice(0, 60)}</span> : '—') },
    {
      key: 'act',
      header: '',
      render: (c) =>
        c.direction === 'outbound' && (c.state === 'dead' || c.state === 'failed') ? (
          <Button size="sm" variant="secondary" loading={replay.isPending} onClick={() => replay.mutate(c.id)}>{t('integrations.replay')}</Button>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader title={t('integrations.title')} subtitle={t('integrations.subtitle')} />
      <Card title={t('integrations.new')}>
        <form
          onSubmit={(e) => { e.preventDefault(); create.mutate(); }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)', alignItems: 'end' }}
        >
          <Input label={t('common.code')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={24} required />
          <Input label={t('settings.nameEn')} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} maxLength={120} required />
          <Input label={t('settings.nameAr')} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} maxLength={120} dir="rtl" required />
          <Button type="submit" loading={create.isPending}>{t('common.create')}</Button>
        </form>
      </Card>

      <Card title={t('integrations.list')}>
        {rows.length === 0 ? (
          <EmptyState title={t('integrations.none')} />
        ) : (
          <ul className="integrations__list">
            {rows.map((i: Integration) => (
              <li key={i.id}>
                <button type="button" className={`integrations__item${i.id === selectedId ? ' is-active' : ''}`} onClick={() => { setSelectedId(i.id); setIssuedToken(null); }}>
                  <span>{ar ? i.nameAr : i.nameEn}</span>
                  <span className="integrations__code">· <bdi>{i.code}</bdi></span>
                  <span className="integrations__counts">
                    {t('integrations.counts', {
                      endpoints: t('integrations.endpoints', { count: i.outboundEndpoints }),
                      tokens: t('integrations.tokens', { count: i.tokens }),
                      mappings: t('integrations.mappings', { count: i.mappings }),
                    })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {selectedId && detailData && (
        <>
          <Card title={t('integrations.outbound')}>
            <form
              onSubmit={(e) => { e.preventDefault(); addEndpoint.mutate(); }}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--space-4)', alignItems: 'end' }}
            >
              <Input label={t('integrations.url')} value={endpoint.url} onChange={(e) => setEndpoint({ ...endpoint, url: e.target.value })} dir="ltr" required />
              <Select label={t('integrations.method')} value={endpoint.method} onChange={(e) => setEndpoint({ ...endpoint, method: e.target.value })}>
                {['POST', 'PUT', 'PATCH'].map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
              <Input label={t('integrations.timeout')} value={endpoint.timeoutMs} onChange={(e) => setEndpoint({ ...endpoint, timeoutMs: e.target.value })} dir="ltr" />
              <Input label={t('integrations.secret')} hint={t('integrations.secretHint')} type="password" value={endpoint.secret} onChange={(e) => setEndpoint({ ...endpoint, secret: e.target.value })} dir="ltr" />
              <Input label={t('integrations.body')} value={endpoint.bodyTemplate} onChange={(e) => setEndpoint({ ...endpoint, bodyTemplate: e.target.value })} dir="ltr" />
              <Select
                label={t('integrations.node')}
                hint={t('integrations.nodeHint')}
                value={endpoint.cycleNodeId}
                onChange={(e) => setEndpoint({ ...endpoint, cycleNodeId: e.target.value })}
              >
                <option value="">{t('integrations.nodeAny')}</option>
                {(cycles.data?.items ?? []).flatMap((c) =>
                  (c.nodes as { id: string; kind: string; stepNo: number | null; label: string }[])
                    .filter((n) => n.kind === 'approval')
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {`${c.code} · ${t('integrations.stage', { n: n.stepNo ?? '' })}`}
                      </option>
                    )),
                )}
              </Select>
              <Button type="submit" loading={addEndpoint.isPending}>{t('common.add')}</Button>
            </form>
            <ul className="integrations__endpoints">
              {detailData.endpoints.map((e) => (
                <li key={e.id}>
                  <Badge tone="neutral">{e.method}</Badge> <span dir="ltr">{e.url ?? '—'}</span>
                  <span className="integrations__code">{e.timeoutMs} ms</span>
                  {e.hasSecret && <Badge tone="info">{t('integrations.hasSecret')}</Badge>}
                  {e.cycleNodeId && <Badge tone="neutral">{t('integrations.oneNode')}</Badge>}
                </li>
              ))}
            </ul>
          </Card>

          <Card title={t('integrations.inbound')}>
            <p className="integrations__hint">{t('integrations.tokenHint')}</p>
            <Button variant="secondary" loading={issueToken.isPending} onClick={() => issueToken.mutate()}>{t('integrations.issueToken')}</Button>
            {issuedToken && (
              <p className="integrations__token">
                <span dir="ltr">{issuedToken}</span>
                <span className="integrations__hint">{t('integrations.tokenOnce')}</span>
              </p>
            )}
            <ul className="integrations__endpoints">
              {detailData.tokens.map((tk) => (
                <li key={tk.id}>
                  <span>{tk.label}</span>
                  <span className="integrations__code">{new Date(tk.createdAt).toLocaleDateString(ar ? 'ar-EG' : 'en-GB')}</span>
                  {tk.revokedAt ? <Badge tone="danger">{t('integrations.revoked')}</Badge> : <Badge tone="success">{t('common.active')}</Badge>}
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <PageHeader title={t('integrations.log')} subtitle={t('integrations.logSubtitle')} />
      <Card>
        <div className="integrations__filters">
          <Select label={t('integrations.direction')} value={filter.direction} onChange={(e) => setFilter({ ...filter, direction: e.target.value })}>
            <option value="">{t('common.all')}</option>
            <option value="inbound">{t('integrations.directionKind.inbound')}</option>
            <option value="outbound">{t('integrations.directionKind.outbound')}</option>
          </Select>
          <Select label={t('common.status')} value={filter.state} onChange={(e) => setFilter({ ...filter, state: e.target.value })}>
            <option value="">{t('common.all')}</option>
            {['pending', 'delivered', 'failed', 'dead'].map((s) => <option key={s} value={s}>{t(`integrations.stateKind.${s}`)}</option>)}
          </Select>
        </div>
        {log.data!.items.length === 0 ? <EmptyState title={t('integrations.noCalls')} /> : <Table columns={callColumns} rows={log.data!.items} rowKey={(c) => c.id} />}
      </Card>
    </>
  );
}
