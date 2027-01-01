import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Select, SkeletonRows, Table, type Column } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { DateText } from '../../../shared/DateText';
import type { IntegrationCall } from '../../../shared/api/types';
import { callMeaning } from './callMeaning';

export function IntegrationCallLog({ data, loading, filter, setFilter, replay, onRowClick }: PayloadDto) {
  const { t } = useTranslation();
  const callColumns: Column<IntegrationCall>[] = [
    { key: 'meaning', header: t('integrations.whatHappened'), render: (c) => callMeaning(t, c) },
    { key: 'when', header: t('integrations.when'), render: (c) => <DateText value={c.createdAt} withTime /> },
    { key: 'direction', header: t('integrations.direction'), render: (c) => <Badge tone={c.direction === 'inbound' ? 'info' : 'neutral'}>{t(`integrations.directionKind.${c.direction}`)}</Badge> },
    { key: 'event', header: t('integrations.event'), render: (c) => c.event ? t(`integrations.eventKind.${c.event}`, { defaultValue: c.event }) : '—' },
    { key: 'connection', header: t('integrations.connection'), render: (c) => <bdi>{c.connectionCode ?? '—'}</bdi> },
    { key: 'actor', header: t('integrations.usedBy'), render: (c) => c.actor.name ?? '—' },
    { key: 'owner', header: t('integrations.owner'), render: (c) => c.mine ? t('integrations.mineShort') : c.owner.name ?? '—' },
    { key: 'via', header: t('integrations.reachedAs'), render: (c) => t(c.viaShareId ? 'integrations.viaShare' : 'integrations.viaOwn') },
    { key: 'state', header: t('common.status'), render: (c) => <Badge tone={c.state === 'delivered' ? 'success' : c.state === 'dead' ? 'danger' : 'warning'}>{t(`integrations.stateKind.${c.state}`)}</Badge> },
    { key: 'attempt', header: t('integrations.attempt'), render: (c) => String(c.attempt) },
    { key: 'latency', header: t('integrations.latency'), render: (c) => c.latencyMs === null ? '—' : `${c.latencyMs} ms` },
    { key: 'error', header: t('integrations.error'), render: (c) => c.error ? <span title={c.error}>{t(`integrations.reasonKind.${c.error}`, { defaultValue: c.error }).slice(0, 60)}</span> : '—' },
    { key: 'act', header: '', render: (c) => c.mine && c.direction === 'outbound' && (c.state === 'dead' || c.state === 'failed')
      ? <Button size="sm" variant="secondary" loading={replay.isPending} onClick={() => replay.mutate(c.id)}>{t('integrations.replay')}</Button> : null },
  ];
  return (
    <>
      <PageHeader title={t('integrations.log')} subtitle={t('integrations.logSubtitle')} />
      <Card>
        <div className="integrations__filters">
          <Select label={t('integrations.direction')} value={filter.direction} onChange={(e) => setFilter({ ...filter, direction: e.target.value })}>
            <option value="">{t('common.all')}</option><option value="inbound">{t('integrations.directionKind.inbound')}</option><option value="outbound">{t('integrations.directionKind.outbound')}</option>
          </Select>
          <Select label={t('common.status')} value={filter.state} onChange={(e) => setFilter({ ...filter, state: e.target.value })}>
            <option value="">{t('common.all')}</option>{['pending', 'delivered', 'failed', 'dead'].map((s) => <option key={s} value={s}>{t(`integrations.stateKind.${s}`)}</option>)}
          </Select>
        </div>
        {loading ? <SkeletonRows label={t('common.loading')} /> : data!.items.length === 0
          ? <EmptyState title={t('integrations.noCalls')} /> : <Table columns={callColumns} rows={data!.items} rowKey={(c) => c.id} onRowClick={onRowClick} />}
      </Card>
    </>
  );
}
