import type { PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Input, Select } from '../../../design-system/components';
import { DateText } from '../../../shared/DateText';
import type { IntegrationDetail, Profile } from '../../../shared/api/types';
import { DestinationGateBadge } from '../destinations/DestinationGate';
import { IntegrationHealthBadge } from './IntegrationHealthBadge';

export function IntegrationConnectionCards({
  detailData,
  personalLink,
  isAdmin,
  profile,
  endpoint,
  setEndpoint,
  issuedToken,
  testResult,
  cycles,
  connectionActions,
}: {
  detailData: IntegrationDetail;
  personalLink: boolean;
  isAdmin: boolean;
  profile: Profile | null;
  endpoint: PayloadDto;
  setEndpoint: (next: PayloadDto) => void;
  issuedToken: string | null;
  testResult: string | null;
  cycles: PayloadDto[];
  connectionActions: PayloadDto;
}) {
  const { t } = useTranslation();
  if (personalLink) return null;
  return (
    <>
      <Card title={t('integrations.outbound')}>
        <form className="integrations__grid" onSubmit={(e) => { e.preventDefault(); connectionActions.addEndpoint.mutate(); }}>
          <Input label={t('integrations.url')} value={endpoint.url} onChange={(e) => setEndpoint({ ...endpoint, url: e.target.value })} dir="ltr" required />
          <Select label={t('integrations.method')} required value={endpoint.method} onChange={(e) => setEndpoint({ ...endpoint, method: e.target.value })}>
            {['POST', 'PUT', 'PATCH'].map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
          <Input label={t('integrations.timeout')} value={endpoint.timeoutMs} onChange={(e) => setEndpoint({ ...endpoint, timeoutMs: e.target.value })} dir="ltr" optional />
          <Input label={t('integrations.secret')} hint={profile?.integrations?.sealingAvailable === false ? t('integrations.noSealHint') : t('integrations.secretHint')} type="password" disabled={profile?.integrations?.sealingAvailable === false} value={endpoint.secret} onChange={(e) => setEndpoint({ ...endpoint, secret: e.target.value })} dir="ltr" optional />
          <Input label={t('integrations.body')} value={endpoint.bodyTemplate} onChange={(e) => setEndpoint({ ...endpoint, bodyTemplate: e.target.value })} dir="ltr" optional />
          <Select label={t('integrations.node')} hint={t('integrations.nodeHint')} optional value={endpoint.cycleNodeId} onChange={(e) => setEndpoint({ ...endpoint, cycleNodeId: e.target.value })}>
            <option value="">{t('integrations.nodeAny')}</option>
            {cycles.flatMap((c) =>
              (c.nodes as { id: string; kind: string; stepNo: number | null }[])
                .filter((n) => n.kind === 'approval')
                .map((n) => (
                  <option key={n.id} value={n.id}>{`${c.code} · ${t('integrations.stage', { n: n.stepNo ?? '' })}`}</option>
                ))
            )}
          </Select>
          <Button type="submit" loading={connectionActions.addEndpoint.isPending}>{t('common.add')}</Button>
        </form>
        <ul className="integrations__endpoints">{detailData.endpoints.map((e) => (
          <li key={e.id}><Badge tone="neutral">{e.method}</Badge> <span dir="ltr">{e.url ?? '—'}</span><span className="integrations__code">{e.timeoutMs} ms</span>
            {e.hasSecret && <Badge tone="info">{t('integrations.hasSecret')}</Badge>}{e.cycleNodeId && <Badge tone="neutral">{t('integrations.oneNode')}</Badge>}
            {e.url && <DestinationGateBadge isAdmin={isAdmin} url={e.url} />}
          </li>
        ))}</ul>
        <div className="integrations__row"><Button variant="secondary" loading={connectionActions.test.isPending} onClick={() => connectionActions.test.mutate()}>{t('integrations.test')}</Button><IntegrationHealthBadge health={detailData.health} />{testResult && <span className="integrations__hint">{testResult}</span>}</div>
      </Card>
      <Card title={t('integrations.inbound')}>
        <p className="integrations__hint">{t('integrations.tokenHint')}</p>
        <Button variant="secondary" loading={connectionActions.issueToken.isPending} onClick={() => connectionActions.issueToken.mutate()}>{t('integrations.issueToken')}</Button>
        {issuedToken && <p className="integrations__token"><span dir="ltr">{issuedToken}</span><span className="integrations__hint">{t('integrations.tokenOnce')}</span></p>}
        <ul className="integrations__endpoints">{detailData.tokens.map((tk) => (
          <li key={tk.id}><span>{tk.label}</span><span className="integrations__code"><DateText value={tk.createdAt} /></span>
            {tk.revokedAt ? <Badge tone="danger">{t('integrations.revoked')}</Badge> : <Badge tone="success">{t('common.active')}</Badge>}
          </li>
        ))}</ul>
      </Card>
    </>
  );
}
