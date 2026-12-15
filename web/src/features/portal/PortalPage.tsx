import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, ExternalLink, Printer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Pager, Select, SkeletonRows, Table, useToast, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { DateField } from '../../shared/DateField';
import { DateFieldValue } from '../../shared/DateText';
import { downloadFile, fetchBlobUrl } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { PortalPaper } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import './PortalPage.css';

/**
 * The Portal: sign in with a Tax Portal user and read that company's papers.
 * The sign-in belongs to the person; the password is sealed on the server.
 * Until the first live sign-in, the screen says it is built against a
 * stand-in portal — that flag comes off only after the live test passes.
 */
export function PortalPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const connections = useQuery({ queryKey: ['portal-connections'], queryFn: queries.portalConnections });
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState({ username: '', password: '', environment: 'production' as 'preproduction' | 'production', siteId: '' });
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const items = connections.data?.items ?? [];
  const selected = items.find((c) => c.id === selectedId) ?? items[0];

  const connect = useMutation({
    mutationFn: () => queries.portalConnect({ username: form.username.trim(), password: form.password, environment: form.environment, siteId: form.siteId || null }),
    onSuccess: async (saved) => {
      setForm({ ...form, password: '' });
      setSelectedId(saved.id);
      toast('success', t('portal.connected'));
      await queryClient.invalidateQueries({ queryKey: ['portal-connections'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });
  const disconnect = useMutation({
    mutationFn: (id: string) => queries.portalDisconnect(id),
    onSuccess: async () => {
      toast('success', t('portal.disconnected'));
      await queryClient.invalidateQueries({ queryKey: ['portal-connections'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const params = new URLSearchParams({ page: String(page) });
  if (q.trim()) params.set('q', q.trim());
  if (type.trim()) params.set('type', type.trim());
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const papers = useQuery({
    queryKey: ['portal-papers', selected?.id, params.toString()],
    queryFn: () => queries.portalPapers(selected!.id, params),
    enabled: Boolean(selected),
  });

  const openPdf = async (paper: PortalPaper, print: boolean) => {
    if (!selected) return;
    const url = await fetchBlobUrl(`/portal/connections/${selected.id}/papers/${encodeURIComponent(paper.uuid)}/pdf`);
    if (!url) {
      toast('error', t('errors.unknown'));
      return;
    }
    const opened = window.open(url, '_blank', 'noopener');
    if (print && opened) {
      opened.addEventListener('load', () => opened.print());
    }
  };

  const columns: Column<PortalPaper>[] = [
    { key: 'date', header: t('portal.date'), render: (r) => (r.issueDate ? <DateFieldValue value={r.issueDate.slice(0, 10)} /> : '—') },
    { key: 'number', header: t('portal.number'), render: (r) => <span dir="ltr">{r.internalId ?? r.uuid}</span> },
    { key: 'type', header: t('portal.type'), render: (r) => r.type ?? '' },
    { key: 'receiver', header: t('portal.receiver'), render: (r) => r.receiverName ?? '' },
    { key: 'status', header: t('portal.status'), render: (r) => r.status ?? '' },
    { key: 'total', header: t('portal.total'), render: (r) => (r.totalAmount ? `${r.totalAmount} ${r.currency ?? ''}` : '') },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <span className="portal-actions">
          <Button type="button" variant="ghost" onClick={() => void openPdf(r, false)}>
            <ExternalLink size={15} /> {t('portal.open')}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void openPdf(r, true)}>
            <Printer size={15} /> {t('portal.print')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => selected && void downloadFile(`/portal/connections/${selected.id}/papers/${encodeURIComponent(r.uuid)}/pdf?download=1`, `eta-${r.uuid}.pdf`).catch((e) => toast('error', apiError(e)))}
          >
            <Download size={15} /> {t('portal.download')}
          </Button>
        </span>
      ),
    },
  ];
  const data = papers.data;

  return (
    <>
      <PageHeader title={t('portal.title')} subtitle={t('portal.subtitle')} />
      <p className="portal-note">{t('portal.liveNote')}</p>

      <Card title={t('portal.connectTitle')}>
        <form
          className="portal-grid"
          onSubmit={(e) => {
            e.preventDefault();
            connect.mutate();
          }}
        >
          <Input label={t('portal.username')} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} dir="ltr" maxLength={200} required />
          <Input label={t('portal.password')} hint={t('portal.passwordHint')} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} dir="ltr" required />
          <Select label={t('portal.environment')} value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value as typeof form.environment })}>
            <option value="production">{t('portal.production')}</option>
            <option value="preproduction">{t('portal.preproduction')}</option>
          </Select>
          <Select label={t('portal.factory')} value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })}>
            <option value="">{t('portal.noFactory')}</option>
            {(profile?.sites ?? []).map((s) => (
              <option key={s.id} value={s.id}>{s.code}</option>
            ))}
          </Select>
          <Button type="submit" loading={connect.isPending}>{t('portal.connect')}</Button>
        </form>
      </Card>

      {connections.isLoading ? (
        <SkeletonRows label={t('common.loading')} />
      ) : items.length === 0 ? (
        <EmptyState title={t('portal.noConnections')} />
      ) : (
        <>
          <form className="docfilters" onSubmit={(e) => e.preventDefault()}>
            <Select label={t('portal.selectConnection')} value={selected?.id ?? ''} onChange={(e) => { setSelectedId(e.target.value); setPage(1); }}>
              {items.map((c) => (
                <option key={c.id} value={c.id}>
                  {`${c.companyName ?? c.username} · ${c.taxRegistrationNo ?? ''} · ${t(`portal.${c.environment}`)}`}
                </option>
              ))}
            </Select>
            <div className="docfilters__search">
              <Input label={t('portal.search')} defaultValue={q} maxLength={100} onBlur={(e) => { setQ(e.target.value); setPage(1); }} />
            </div>
            <Input label={t('portal.type')} defaultValue={type} maxLength={40} onBlur={(e) => { setType(e.target.value); setPage(1); }} />
            <DateField label={t('portal.from')} value={from} onChange={(v) => { setFrom(v); setPage(1); }} />
            <DateField label={t('portal.to')} value={to} onChange={(v) => { setTo(v); setPage(1); }} />
          </form>
          {selected && (
            <p className="portal-note">
              <Badge tone="info">{t(`portal.${selected.environment}`)}</Badge>{' '}
              {selected.companyName ?? ''} {selected.taxRegistrationNo ? <span dir="ltr">{selected.taxRegistrationNo}</span> : null}{' '}
              <Button type="button" variant="ghost" loading={disconnect.isPending} onClick={() => disconnect.mutate(selected.id)}>
                {t('portal.disconnect')}
              </Button>
            </p>
          )}
          <Card flush>
            {papers.isLoading ? (
              <SkeletonRows label={t('common.loading')} />
            ) : papers.isError ? (
              <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void papers.refetch()}>{t('common.retry')}</Button>} />
            ) : data!.items.length === 0 ? (
              <EmptyState title={t('portal.empty')} />
            ) : (
              <>
                <Table columns={columns} rows={data!.items} rowKey={(r) => r.uuid} />
                <Pager
                  page={data!.page}
                  pageSize={data!.pageSize}
                  total={data!.total}
                  summary={t('common.pageSummary', { from: (data!.page - 1) * data!.pageSize + 1, to: Math.min(data!.page * data!.pageSize, data!.total), total: data!.total })}
                  previousLabel={t('common.previous')}
                  nextLabel={t('common.next')}
                  onPage={setPage}
                />
              </>
            )}
          </Card>
        </>
      )}
    </>
  );
}
