import { useQuery } from '@tanstack/react-query';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card, EmptyState, Select, SkeletonRows, Table, type Column } from '../../design-system/components';
import { DateField } from '../../shared/DateField';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { StuckDocument, HolderLoad } from '../../shared/api/types';
import { ALL_SITES, useAuth } from '../../shared/auth/AuthContext';

/** Formats a waiting time as days and hours. */
export function useWaited() {
  const { t } = useTranslation();
  // Plain words, not a stopwatch: "just now", "3 hours", "2 days 5 hours".
  return (hours: number) => {
    if (hours < 1) return t('tracking.justNow');
    if (hours < 24) return t('tracking.hoursWaited', { count: hours });
    const days = Math.floor(hours / 24);
    const rest = hours % 24;
    const dayPart = t('tracking.daysWaited', { count: days });
    return rest === 0 ? dayPart : `${dayPart} ${t('tracking.hoursWaited', { count: rest })}`;
  };
}

/** Paper tracking: documents that stopped moving, and who is holding how many. Gated by tracking.view. */
export function TrackingPage() {
  const { t } = useTranslation();
  const { activeSite, profile } = useAuth();
  const waited = useWaited();
  const { state, setter } = useViewModelState({ minHours: 24, type: '', holder: '', from: '', to: '', whose: 'all' });
  const { minHours, type, holder, from, to, whose } = state;
  const setMinHours = setter('minHours'); const setType = setter('type'); const setHolder = setter('holder');
  const setFrom = setter('from'); const setTo = setter('to'); const setWhose = setter('whose');
  const siteId = activeSite !== ALL_SITES ? activeSite : undefined;
  const stuck = useQuery({
    queryKey: ['tracking-stuck', minHours, siteId, type, holder, from, to, whose],
    queryFn: () => queries.trackingStuck(minHours, siteId, type || undefined, holder || undefined,
      from || undefined, to || undefined, whose),
  });
  // Who can hold a paper: a role, or one named person. The list comes from the papers on screen, so a
  // value always means something the person can see, and the label is the role's name when it is a role.
  const holderOptions = [...new Set((stuck.data?.items ?? []).map((r) => r.roleCode).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value, label: t(`roles.${value}`, { defaultValue: value }) }));
  const load = useQuery({ queryKey: ['tracking-workload', siteId], queryFn: () => queries.trackingWorkload(siteId) });

  const stuckCols: Column<StuckDocument>[] = [
    { key: 'num', header: t('tracking.number'), render: (r) => <Link to={`/documents/${r.id}`}><bdi>{r.number ?? '-'}</bdi></Link> },
    { key: 'type', header: t('common.type'), render: (r) => <bdi>{r.typeCode}</bdi> },
    { key: 'sum', header: t('tracking.summary'), render: (r) => r.summary },
    { key: 'site', header: t('common.factory'), render: (r) => r.siteCode },
    { key: 'stage', header: t('tracking.stage'), render: (r) => `${r.step} · ${r.roleCode ? t(`roles.${r.roleCode}`) : ''}` },
    { key: 'wait', header: t('tracking.waiting'), render: (r) => waited(r.hours) },
  ];
  const loadCols: Column<HolderLoad>[] = [
    { key: 'name', header: t('tracking.person'), render: (r) => r.name },
    { key: 'count', header: t('tracking.papers'), render: (r) => r.count },
    { key: 'old', header: t('tracking.oldest'), render: (r) => <Link to={`/documents/${r.oldestDocumentId}`}><bdi>{r.oldestNumber ?? '-'}</bdi> · {waited(r.oldestHours)}</Link> },
  ];

  return (
    <>
      <FactoryScope />
      <PageHeader title={t('tracking.title')} subtitle={t('tracking.subtitle')} />
      <h3 className="card__title" style={{ marginBlock: 'var(--space-3)' }}>{t('tracking.stuckTitle')}</h3>
      {/* His words: a strong, simple, organized filter system side by side - how long it has waited, the
          paper type, and who is holding it. Each narrows the same list; the scope still decides what the
          person may see at all. */}
      <div className="docfilters docfilters--labelled">
        <Select label={t('tracking.waitingAtLeast')} value={String(minHours)} onChange={(e) => setMinHours(Number(e.target.value))}>
          {[4, 24, 48, 72, 168].map((h) => <option key={h} value={h}>{waited(h)}</option>)}
        </Select>
        <Select label={t('tracking.whose')} value={whose} onChange={(e) => setWhose(e.target.value)}>
          <option value="all">{t('tracking.whoseAll')}</option>
          <option value="mine">{t('tracking.whoseMine')}</option>
          <option value="department">{t('tracking.whoseDepartment')}</option>
        </Select>
        <Select label={t('common.type')} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">{t('archive.allTypes')}</option>
          {(profile?.typeCodes ?? []).map((code) => <option key={code} value={code}>{t(`docTypes.${code}`, { defaultValue: code })}</option>)}
        </Select>
        <Select label={t('tracking.holderFilter')} value={holder} onChange={(e) => setHolder(e.target.value)}>
          <option value="">{t('common.all')}</option>
          {holderOptions.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
        </Select>
        <DateField label={t('tracking.reachedStageFrom')} value={from} onChange={setFrom} />
        <DateField label={t('tracking.reachedStageTo')} value={to} onChange={setTo} />
      </div>
      <Card flush>
        {stuck.isLoading ? <SkeletonRows label={t('common.loading')} /> : (stuck.data?.items.length ?? 0) === 0 ? <EmptyState title={t('tracking.noneStuck')} /> : <Table columns={stuckCols} rows={stuck.data!.items} rowKey={(r) => r.id} />}
      </Card>
      <h3 className="card__title" style={{ marginBlock: 'var(--space-5) var(--space-3)' }}>{t('tracking.loadTitle')}</h3>
      <Card flush>
        {load.isLoading ? <SkeletonRows label={t('common.loading')} /> : (load.data?.holders.length ?? 0) === 0 ? <EmptyState title={t('tracking.noneHeld')} /> : <Table columns={loadCols} rows={load.data!.holders} rowKey={(r) => r.userId} />}
      </Card>
    </>
  );
}
