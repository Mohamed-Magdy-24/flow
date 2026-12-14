import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, SkeletonRows, Table, useToast, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { Integration, IntegrationCall, IntegrationDetail, IntegrationShare } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import './IntegrationsPage.css';

/**
 * My connections: the accounts this person has at the systems outside Flow.
 *
 * A connection is theirs. Its secret is theirs, nobody else uses it unless they share it, and an
 * administrator can see that it exists and whether it is healthy without ever seeing the secret. The
 * page shows three groups because that is the whole truth of who can use what: mine, shared with me,
 * and — for an administrator — every connection in the installation as metadata only.
 */
export function IntegrationsPage() {
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const canConnect = can('admin.integrations');
  const name = (c: { nameEn: string; nameAr: string }) => (ar ? c.nameAr : c.nameEn);

  const connections = useQuery({ queryKey: ['integrations'], queryFn: queries.integrations });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users, enabled: canConnect });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites, enabled: canConnect });
  const cycles = useQuery({ queryKey: ['cycles'], queryFn: queries.adminCycles, enabled: canConnect });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detail = useQuery({ queryKey: ['integration', selectedId], queryFn: () => queries.integration(selectedId!), enabled: Boolean(selectedId) });
  const [filter, setFilter] = useState({ direction: '', state: '' });
  const log = useQuery({
    queryKey: ['integration-calls', filter.direction, filter.state],
    queryFn: () => queries.integrationCalls({ direction: filter.direction || undefined, state: filter.state || undefined }),
  });

  const [form, setForm] = useState({ code: '', nameEn: '', nameAr: '' });
  const [endpoint, setEndpoint] = useState({ url: '', method: 'POST', bodyTemplate: '', timeoutMs: '10000', secret: '', cycleNodeId: '' });
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [shareForm, setShareForm] = useState({ subjectKind: 'user' as 'user' | 'role' | 'site', userId: '', role: '', siteId: '' });
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['integrations'] });
    await queryClient.invalidateQueries({ queryKey: ['integration'] });
    await queryClient.invalidateQueries({ queryKey: ['integration-calls'] });
    await queryClient.invalidateQueries({ queryKey: ['me'] });
  };

  const create = useMutation({
    mutationFn: () => queries.createIntegration({ code: form.code.trim().toUpperCase(), nameEn: form.nameEn, nameAr: form.nameAr, enabled: true }),
    onSuccess: async (r) => { setForm({ code: '', nameEn: '', nameAr: '' }); setSelectedId(r.id); toast('success', t('settings.saved')); await refresh(); },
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
    onSuccess: async () => { setEndpoint({ url: '', method: 'POST', bodyTemplate: '', timeoutMs: '10000', secret: '', cycleNodeId: '' }); toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const issueToken = useMutation({
    mutationFn: () => queries.issueIntegrationToken(selectedId!, { label: `${i18n.language}-${Date.now()}` }),
    onSuccess: async (r) => { setIssuedToken(r.token); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const test = useMutation({
    mutationFn: () => queries.testIntegration(selectedId!),
    onSuccess: async (r) => {
      setTestResult(r.ok ? t('integrations.testOk', { ms: r.latencyMs }) : t('integrations.testFailed', { error: r.error ?? '' }));
      await refresh();
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const share = useMutation({
    mutationFn: () =>
      queries.shareIntegration(selectedId!, {
        subjectKind: shareForm.subjectKind,
        ...(shareForm.subjectKind === 'user' ? { userId: shareForm.userId } : {}),
        ...(shareForm.subjectKind === 'role' ? { role: shareForm.role } : {}),
        ...(shareForm.subjectKind === 'site' ? { siteId: shareForm.siteId } : {}),
      }),
    onSuccess: async () => { setShareForm({ subjectKind: 'user', userId: '', role: '', siteId: '' }); toast('success', t('settings.saved')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const revokeShare = useMutation({
    mutationFn: (shareId: string) => queries.revokeIntegrationShare(selectedId!, shareId),
    onSuccess: async () => { toast('success', t('integrations.shareRevoked')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const revoke = useMutation({
    mutationFn: () => queries.revokeIntegration(selectedId!),
    onSuccess: async () => { setConfirmRevoke(false); setSelectedId(null); toast('success', t('integrations.revokedNotice')); await refresh(); },
    onError: (e) => toast('error', apiError(e)),
  });
  const replay = useMutation({
    mutationFn: (id: string) => queries.replayIntegrationCall(id),
    onSuccess: async () => { toast('success', t('integrations.replayed')); await queryClient.invalidateQueries({ queryKey: ['integration-calls'] }); },
    onError: (e) => toast('error', apiError(e)),
  });

  if (connections.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (connections.isError) return <EmptyState tone="error" title={t('errors.unknown')} />;

  const rows = connections.data!.items;
  const mine = rows.filter((c) => c.mine);
  const shared = rows.filter((c) => !c.mine && c.sharedWithMe !== null);
  const others = rows.filter((c) => !c.mine && c.sharedWithMe === null);
  const detailData = detail.data as IntegrationDetail | undefined;

  const healthBadge = (h: Integration['health']) => (
    <Badge tone={h === 'healthy' ? 'success' : h === 'unhealthy' ? 'danger' : 'neutral'}>{t(`integrations.health.${h}`)}</Badge>
  );

  const callColumns: Column<IntegrationCall>[] = [
    { key: 'when', header: t('integrations.when'), render: (c) => new Date(c.createdAt).toLocaleString(ar ? 'ar-EG' : 'en-GB') },
    { key: 'direction', header: t('integrations.direction'), render: (c) => <Badge tone={c.direction === 'inbound' ? 'info' : 'neutral'}>{t(`integrations.directionKind.${c.direction}`)}</Badge> },
    { key: 'event', header: t('integrations.event'), render: (c) => (c.event ? t(`integrations.eventKind.${c.event}`, { defaultValue: c.event }) : '—') },
    { key: 'connection', header: t('integrations.connection'), render: (c) => <bdi>{c.connectionCode ?? '—'}</bdi> },
    { key: 'actor', header: t('integrations.usedBy'), render: (c) => c.actor.name ?? '—' },
    { key: 'owner', header: t('integrations.owner'), render: (c) => (c.mine ? t('integrations.mineShort') : c.owner.name ?? '—') },
    { key: 'via', header: t('integrations.reachedAs'), render: (c) => t(c.viaShareId ? 'integrations.viaShare' : 'integrations.viaOwn') },
    { key: 'state', header: t('common.status'), render: (c) => <Badge tone={c.state === 'delivered' ? 'success' : c.state === 'dead' ? 'danger' : 'warning'}>{t(`integrations.stateKind.${c.state}`)}</Badge> },
    { key: 'attempt', header: t('integrations.attempt'), render: (c) => String(c.attempt) },
    { key: 'latency', header: t('integrations.latency'), render: (c) => (c.latencyMs === null ? '—' : `${c.latencyMs} ms`) },
    { key: 'error', header: t('integrations.error'), render: (c) => (c.error ? <span title={c.error}>{t(`integrations.reasonKind.${c.error}`, { defaultValue: c.error }).slice(0, 60)}</span> : '—') },
    {
      key: 'act',
      header: '',
      render: (c) =>
        c.mine && c.direction === 'outbound' && (c.state === 'dead' || c.state === 'failed') ? (
          <Button size="sm" variant="secondary" loading={replay.isPending} onClick={() => replay.mutate(c.id)}>{t('integrations.replay')}</Button>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader title={t('integrations.connectionsTitle')} subtitle={t('integrations.connectionsSubtitle')} />

      {canConnect && (
        <Card title={t('integrations.connectOwn')}>
          <p className="integrations__hint">{t('integrations.connectOwnHint')}</p>
          <form
            className="integrations__grid"
            onSubmit={(e) => { e.preventDefault(); create.mutate(); }}
          >
            <Input label={t('common.code')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} maxLength={24} required />
            <Input label={t('settings.nameEn')} value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} maxLength={120} required />
            <Input label={t('settings.nameAr')} value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} maxLength={120} dir="rtl" required />
            <Button type="submit" loading={create.isPending}>{t('integrations.connect')}</Button>
          </form>
        </Card>
      )}

      {mine.length === 0 && !canConnect && (
        <Card>
          <EmptyState title={t('integrations.noConnectionTitle')} body={t('integrations.noConnectionHint')} />
        </Card>
      )}

      {mine.length > 0 && (
        <Card title={t('integrations.mine')}>
          <ul className="integrations__list">
            {mine.map((i) => (
              <li key={i.id}>
                <button type="button" className={`integrations__item${i.id === selectedId ? ' is-active' : ''}`} onClick={() => { setSelectedId(i.id); setIssuedToken(null); setTestResult(null); }}>
                  <span>{name(i)}</span>
                  <span className="integrations__code">· <bdi>{i.code}</bdi></span>
                  {healthBadge(i.health)}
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
        </Card>
      )}

      {shared.length > 0 && (
        <Card title={t('integrations.sharedWithMe')}>
          <p className="integrations__hint">{t('integrations.sharedWithMeHint')}</p>
          <ul className="integrations__list">
            {shared.map((i) => (
              <li key={i.id} className="integrations__shared">
                <span>{name(i)}</span>
                <span className="integrations__code">· <bdi>{i.code}</bdi></span>
                {healthBadge(i.health)}
                <span className="integrations__counts">
                  {t('integrations.sharedBy', { name: i.sharedWithMe?.sharedBy.name ?? i.owner.name ?? '' })}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {selectedId && detailData && detailData.full && (
        <>
          <Card title={t('integrations.outbound')}>
            <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); addEndpoint.mutate(); }}>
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
            <div className="integrations__row">
              <Button variant="secondary" loading={test.isPending} onClick={() => test.mutate()}>{t('integrations.test')}</Button>
              {healthBadge(detailData.health)}
              {testResult && <span className="integrations__hint">{testResult}</span>}
            </div>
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

          <Card title={t('integrations.sharing')}>
            <p className="integrations__hint">{t('integrations.sharingHint')}</p>
            <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); share.mutate(); }}>
              <Select label={t('integrations.shareWith')} value={shareForm.subjectKind} onChange={(e) => setShareForm({ ...shareForm, subjectKind: e.target.value as 'user' | 'role' | 'site' })}>
                <option value="user">{t('integrations.subjectKind.user')}</option>
                <option value="role">{t('integrations.subjectKind.role')}</option>
                <option value="site">{t('integrations.subjectKind.site')}</option>
              </Select>
              {shareForm.subjectKind === 'user' && (
                <Select label={t('integrations.person')} value={shareForm.userId} onChange={(e) => setShareForm({ ...shareForm, userId: e.target.value })} required>
                  <option value="">—</option>
                  {(users.data?.items ?? []).filter((u) => u.id !== profile?.id).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                </Select>
              )}
              {shareForm.subjectKind === 'role' && (
                <Select label={t('integrations.role')} value={shareForm.role} onChange={(e) => setShareForm({ ...shareForm, role: e.target.value })} required>
                  <option value="">—</option>
                  {(profile?.catalog?.roles ?? []).map((r) => <option key={r} value={r}>{t(`roles.${r}`, { defaultValue: r })}</option>)}
                </Select>
              )}
              {shareForm.subjectKind === 'site' && (
                <Select label={t('integrations.factory')} value={shareForm.siteId} onChange={(e) => setShareForm({ ...shareForm, siteId: e.target.value })} required>
                  <option value="">—</option>
                  {(sites.data?.items ?? []).map((s) => <option key={s.id} value={s.id}>{ar ? s.nameAr : s.nameEn}</option>)}
                </Select>
              )}
              <Button type="submit" loading={share.isPending}>{t('integrations.share')}</Button>
            </form>
            {detailData.shares.filter((s) => s.revokedAt === null).length === 0 ? (
              <p className="integrations__hint">{t('integrations.noShares')}</p>
            ) : (
              <ul className="integrations__endpoints">
                {detailData.shares.filter((s) => s.revokedAt === null).map((s: IntegrationShare) => (
                  <li key={s.id}>
                    <Badge tone="neutral">{t(`integrations.subjectKind.${s.subjectKind}`)}</Badge>
                    <span>{s.subjectKind === 'user' ? s.userName : s.subjectKind === 'role' ? t(`roles.${s.role}`, { defaultValue: s.role }) : (ar ? s.siteNameAr : s.siteNameEn)}</span>
                    <Button size="sm" variant="danger" loading={revokeShare.isPending} onClick={() => revokeShare.mutate(s.id)}>{t('integrations.stopSharing')}</Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t('integrations.stop')}>
            <p className="integrations__hint">{t('integrations.stopHint')}</p>
            <Button variant="danger" onClick={() => setConfirmRevoke(true)}>{t('integrations.stop')}</Button>
          </Card>
        </>
      )}

      {others.length > 0 && (
        <Card title={t('integrations.everyConnection')}>
          <p className="integrations__hint">{t('integrations.everyConnectionHint')}</p>
          <ul className="integrations__endpoints">
            {others.map((i) => (
              <li key={i.id}>
                <bdi>{i.code}</bdi>
                <span>{name(i)}</span>
                <span className="integrations__code">{t('integrations.ownerIs', { name: i.owner.name ?? '' })}</span>
                {healthBadge(i.health)}
              </li>
            ))}
          </ul>
        </Card>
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
        {log.isLoading ? <SkeletonRows label={t('common.loading')} /> : log.data!.items.length === 0 ? <EmptyState title={t('integrations.noCalls')} /> : <Table columns={callColumns} rows={log.data!.items} rowKey={(c) => c.id} />}
      </Card>

      {confirmRevoke && (
        <Dialog
          title={t('integrations.stopTitle')}
          onClose={() => setConfirmRevoke(false)}
          actions={
            <>
              <Button variant="ghost" onClick={() => setConfirmRevoke(false)}>{t('common.cancel')}</Button>
              <Button variant="danger" loading={revoke.isPending} onClick={() => revoke.mutate()}>{t('integrations.stop')}</Button>
            </>
          }
        >
          <p>{t('integrations.stopBody')}</p>
        </Dialog>
      )}
    </>
  );
}
