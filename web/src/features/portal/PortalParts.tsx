import type { PayloadDto } from '../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Download, ExternalLink, Printer } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, Pager, Select, SkeletonRows, Table, type Column } from '../../design-system/components';
import { DateField } from '../../shared/DateField';
import { DateFieldValue } from '../../shared/DateText';
import type { PortalPaper } from '../../shared/api/types';
import '../documents/DocumentListPage.css';

export function PortalView({
  profile, connections, selected, items, form, setForm, connect, disconnect, q, setQ, type, setType,
  from, setFrom, to, setTo, page: _page, setPage, setSelectedId, papers, data, openPdf, downloadPdf,
}: PayloadDto) {
  const { t } = useTranslation();
  const columns: Column<PortalPaper>[] = [
    { key: 'date', header: t('portal.date'), render: (row) => row.issueDate ? <DateFieldValue value={row.issueDate.slice(0, 10)} /> : '—' },
    { key: 'number', header: t('portal.number'), render: (row) => <span dir="ltr">{row.internalId ?? row.uuid}</span> },
    { key: 'type', header: t('portal.type'), render: (row) => row.type ?? '' },
    { key: 'receiver', header: t('portal.receiver'), render: (row) => row.receiverName ?? '' },
    { key: 'status', header: t('portal.status'), render: (row) => row.status ?? '' },
    { key: 'total', header: t('portal.total'), render: (row) => row.totalAmount ? `${row.totalAmount} ${row.currency ?? ''}` : '' },
    { key: 'actions', header: '', render: (row) => (
      <span className="portal-actions">
        <Button type="button" variant="ghost" onClick={() => openPdf(row, false)}><ExternalLink size={15} /> {t('portal.open')}</Button>
        <Button type="button" variant="ghost" onClick={() => openPdf(row, true)}><Printer size={15} /> {t('portal.print')}</Button>
        <Button type="button" variant="ghost" onClick={() => downloadPdf(row)}><Download size={15} /> {t('portal.download')}</Button>
      </span>
    ) },
  ];
  return (
    <>
      <p className="portal-note">{t('portal.liveNote')}</p>
      <Card title={t('portal.connectTitle')}>
        <form className="portal-grid" onSubmit={(event) => { event.preventDefault(); connect.mutate(); }}>
          <Input label={t('portal.username')} value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} dir="ltr" maxLength={200} required />
          <Input label={t('portal.password')} hint={t('portal.passwordHint')} type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} dir="ltr" required />
          <Select label={t('portal.environment')} required value={form.environment} onChange={(event) => setForm({ ...form, environment: event.target.value })}>
            <option value="production">{t('portal.production')}</option><option value="preproduction">{t('portal.preproduction')}</option>
          </Select>
          <Select label={t('portal.factory')} optional value={form.siteId} onChange={(event) => setForm({ ...form, siteId: event.target.value })}>
            <option value="">{t('portal.noFactory')}</option>{(profile?.sites ?? []).map((site: PayloadDto) => <option key={site.id} value={site.id}>{site.code}</option>)}
          </Select>
          <Button type="submit" loading={connect.isPending}>{t('portal.connect')}</Button>
        </form>
      </Card>
      {connections.isLoading ? <SkeletonRows label={t('common.loading')} /> :
        items.length === 0 ? <EmptyState title={t('portal.noConnections')} /> : (
        <>
          <form className="docfilters" onSubmit={(event) => event.preventDefault()}>
            <Select label={t('portal.selectConnection')} value={selected?.id ?? ''} onChange={(event) => { setSelectedId(event.target.value); setPage(1); }}>
              {items.map((item: PayloadDto) => <option key={item.id} value={item.id}>{`${item.companyName ?? item.username} · ${item.taxRegistrationNo ?? ''} · ${t(`portal.${item.environment}`)}`}</option>)}
            </Select>
            <div className="docfilters__search"><Input label={t('portal.search')} defaultValue={q} maxLength={100} onBlur={(event) => { setQ(event.target.value); setPage(1); }} /></div>
            <Input label={t('portal.type')} defaultValue={type} maxLength={40} onBlur={(event) => { setType(event.target.value); setPage(1); }} />
            <DateField label={t('portal.from')} value={from} onChange={(value) => { setFrom(value); setPage(1); }} />
            <DateField label={t('portal.to')} value={to} onChange={(value) => { setTo(value); setPage(1); }} />
          </form>
          {selected && (
            <p className="portal-note">
              <Badge tone="info">{t(`portal.${selected.environment}`)}</Badge>{' '}
              {selected.companyName ?? ''} {selected.taxRegistrationNo ? <span dir="ltr">{selected.taxRegistrationNo}</span> : null}{' '}
              <Button type="button" variant="ghost" loading={disconnect.isPending} onClick={() => disconnect.mutate(selected.id)}>{t('portal.disconnect')}</Button>
            </p>
          )}
          <Card flush>
            {papers.isLoading ? <SkeletonRows label={t('common.loading')} /> :
              papers.isError ? <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={() => void papers.refetch()}>{t('common.retry')}</Button>} /> :
              data!.items.length === 0 ? <EmptyState title={t('portal.empty')} /> : (
                <>
                  <Table columns={columns} rows={data!.items} rowKey={(row) => row.uuid} />
                  <Pager page={data!.page} pageSize={data!.pageSize} total={data!.total}
                    summary={t('common.pageSummary', { from: (data!.page - 1) * data!.pageSize + 1, to: Math.min(data!.page * data!.pageSize, data!.total), total: data!.total })}
                    previousLabel={t('common.previous')} nextLabel={t('common.next')} onPage={setPage} />
                </>
              )}
          </Card>
        </>
      )}
    </>
  );
}
