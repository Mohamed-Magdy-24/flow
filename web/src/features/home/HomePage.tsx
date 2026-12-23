import { useQuery } from '@tanstack/react-query';
import { iso } from '../../shared/bidi';
import { ArrowUpRight, CheckCircle2, Inbox, Reply, Send, ThumbsUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AreaChart, Avatar, Badge, EmptyState, ProgressRow, QueryError, SkeletonRows, Sparkline } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { appLocale } from '../../shared/format';
import { useAuth } from '../../shared/auth/AuthContext';
import './HomePage.css';

const one = () => new URLSearchParams({ page: '1', page_size: '1' });

const monthLabel = (ym: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(`${ym}-01T00:00:00`));

export function HomePage() {
  const { t, i18n } = useTranslation();
  const { profile, can, activeSite } = useAuth();
  const approver = can('documents.approve');
  const canDash = can('dashboards');
  const locale = appLocale(i18n.language);

  const awaiting = useQuery({ queryKey: ['inbox-count', activeSite], queryFn: () => queries.inbox(one(), activeSite), enabled: approver });
  const review = useQuery({ queryKey: ['home-review', activeSite], queryFn: () => queries.documents(new URLSearchParams({ status: 'IN_REVIEW', scope: 'mine', page: '1', page_size: '1' }), activeSite) });
  const returned = useQuery({ queryKey: ['home-returned', activeSite], queryFn: () => queries.documents(new URLSearchParams({ status: 'RETURNED', scope: 'mine', page: '1', page_size: '1' }), activeSite) });
  const recent = useQuery({ queryKey: ['home-recent', activeSite], queryFn: () => queries.documents(new URLSearchParams({ scope: 'mine', page: '1', page_size: '5' }), activeSite) });
  const dash = useQuery({
    queryKey: ['home-dash', activeSite],
    queryFn: () => queries.dashboard(new URLSearchParams({ months: '12' }), activeSite),
    enabled: canDash,
  });

  const summary = dash.isSuccess ? dash.data : undefined;
  const byMonth = summary?.byMonth ?? [];
  const thisMonth = byMonth[byMonth.length - 1];
  const lastMonth = byMonth[byMonth.length - 2];
  const pendingTotal = summary?.pendingByStage.reduce((a, s) => a + s.count, 0);
  const returnedPct = summary && summary.returnedRate.submitted > 0 ? Math.round((summary.returnedRate.returned / summary.returnedRate.submitted) * 100) : null;
  // A percentage needs something to be a percentage of: with nothing submitted there is no rate to
  // report, so the card says so instead of claiming a perfect score out of zero.
  const cleanPct = returnedPct === null ? null : 100 - returnedPct;
  const delta = thisMonth && lastMonth && lastMonth.submitted > 0 ? Math.round(((thisMonth.submitted - lastMonth.submitted) / lastMonth.submitted) * 100) : null;
  const deltaApproved = thisMonth && lastMonth && lastMonth.approved > 0 ? Math.round(((thisMonth.approved - lastMonth.approved) / lastMonth.approved) * 100) : null;
  const spark = byMonth.map((m) => m.submitted);
  const sparkApproved = byMonth.map((m) => m.approved);
  const awaitingTotal = awaiting.isSuccess ? awaiting.data.total : undefined;
  const reviewTotal = review.isSuccess ? review.data.total : undefined;
  const returnedTotal = returned.isSuccess ? returned.data.total : undefined;
  const mine = reviewTotal !== undefined && returnedTotal !== undefined ? reviewTotal + returnedTotal : undefined;
  const countsFailed = (approver && awaiting.isError) || review.isError || returned.isError;
  const countsLine = countsFailed ? t('home.subtitleUnknown') : mine === undefined ? null
    : !approver ? t('home.subtitleMine', { mine })
    : awaitingTotal === undefined ? null : t('home.subtitle', { awaiting: awaitingTotal, mine });
  const hour = new Date().getHours();
  const greeting = hour < 12 ? t('home.morning') : hour < 18 ? t('home.afternoon') : t('home.evening');

  return (
    <div className="home">
      <header className="home__head">
        <div>
          <h1 className="home__greeting">
            {greeting}{t('detail.nameSep')}{iso(profile?.fullName.split(' ')[0] ?? '')}
          </h1>
          {countsLine !== null && <p className="home__sub">{countsLine}</p>}
        </div>
        <div className="home__actions">
          <Link to="/documents/new" className="pill pill--ghost">
            <Send size={15} />
            {t('nav.newDocument')}
          </Link>
          {approver && (
            <Link to="/approvals" className="pill pill--solid">
              <Reply size={15} />
              {t('home.queue')}
              {awaitingTotal !== undefined && <span className="pill__chip">{awaitingTotal}</span>}
            </Link>
          )}
        </div>
      </header>

      {/* The throughput plate and the stage mix are the aggregate view: a person without the dashboards
          right gets their own desk instead of an empty instrument. Nothing is invented to fill it. */}
      {canDash && (dash.isError ? (
        <QueryError onRetry={() => void dash.refetch()} />
      ) : !summary ? (
        <SkeletonRows rows={3} label={t('common.loading')} />
      ) : (
      <div className="home__grid">
        <section className="hero">
          <div className="hero__top">
            <div>
              <div className="hero__label eyebrow">{t('home.throughput')}</div>
              {thisMonth && <div className="hero__number">
                {thisMonth.submitted}
                <span className="hero__unit">{t('home.thisMonth')}</span>
              </div>}
              {delta !== null && (
                <span className="hero__delta">
                  <ArrowUpRight size={13} />
                  {Math.abs(delta)}% {t('home.vsLastMonth')}
                </span>
              )}
            </div>
            <div className="hero__kpis">
              <div className="hero__kpi">
                <div className="hero__kpiv">{pendingTotal}</div>
                <div className="hero__kpil">{t('home.pendingNow')}</div>
              </div>
              {returnedPct !== null && <div className="hero__kpi">
                <div className="hero__kpiv">{returnedPct}%</div>
                <div className="hero__kpil">{t('home.returnedRate')}</div>
              </div>}
              {thisMonth && <div className="hero__kpi">
                <div className="hero__kpiv">{thisMonth.approved}</div>
                <div className="hero__kpil">{t('home.approvedMonth')}</div>
              </div>}
            </div>
          </div>
          {byMonth.length > 1 ? (
            <AreaChart
              tone="light"
              height={236}
              formatValue={(v) => new Intl.NumberFormat(locale).format(v)}
              points={byMonth.map((m) => ({ label: monthLabel(m.month, locale), value: m.submitted, compare: m.approved }))}
              compareLabel={t('home.chartApproved')}
            />
          ) : null}
        </section>

        <section className="card stagemix">
          <div className="stagemix__head">
            <div>
              <h3 className="card__title">{t('home.stageMix')}</h3>
              <p className="card__subtitle">{t('home.stageMixSub', { total: pendingTotal })}</p>
            </div>
            <Link to="/approvals" className="stagemix__link" aria-label={t('approvals.title')}>
              <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="stagemix__rows">
            {summary.pendingByStage.map((s) => (
              <ProgressRow
                key={s.stepNo}
                label={t('home.stage', { n: s.stepNo })}
                caption={t(`roles.${s.roleCode}`)}
                value={s.count}
                max={Math.max(...summary.pendingByStage.map((x) => x.count))}
                display={String(s.count)}
              />
            ))}
            {summary.pendingByStage.length === 0 && <EmptyState title={t('home.noPending')} />}
          </div>
          <footer className="stagemix__foot">
            <span className="stagemix__thumb">
              <ThumbsUp size={14} />
            </span>
            {cleanPct === null ? t('home.noSubmittedYet') : t('home.cleanRate', { pct: cleanPct })}
          </footer>
        </section>
      </div>
      ))}

      <div className="tiles">
        {[
          { icon: <Inbox size={16} />, label: t('home.awaiting'), value: awaitingTotal, data: spark, to: '/approvals', show: approver, hl: true },
          { icon: <CheckCircle2 size={16} />, label: t('home.approvedMonth'), value: thisMonth?.approved, data: sparkApproved, to: '/documents?status=APPROVED', show: true, chip: deltaApproved !== null ? `${deltaApproved >= 0 ? '↑' : '↓'} ${Math.abs(deltaApproved)}%` : null, chipCaption: t('home.vsLastMonth') },
          { icon: <Reply size={16} />, label: t('home.returned'), value: returnedTotal, data: spark, to: '/documents?status=RETURNED', show: true },
          { icon: <Inbox size={16} />, label: t('home.inReview'), value: reviewTotal, data: spark, to: '/documents?status=IN_REVIEW', show: true },
        ]
          .filter((x) => x.show)
          .map((x) => (
            <Link key={x.label} to={x.to} className={`tile${x.hl ? ' tile--hl' : ''}`}>
              <div className="tile__head">
                <span className="tile__icon">{x.icon}</span>
                <span className="tile__label">{x.label}</span>
              </div>
              {x.value !== undefined && <div className="tile__value">{x.value}</div>}
              <div className="tile__foot">
                {'chip' in x && x.chip ? (
                  <span className="tile__delta">
                    <span className="tile__chip">{x.chip}</span>
                    <span className="tile__caption">{x.chipCaption}</span>
                  </span>
                ) : null}
                <Sparkline values={x.data} />
              </div>
            </Link>
          ))}
      </div>

      <section className="card recent">
        <div className="recent__head">
          <h3 className="card__title">{t('home.recent')}</h3>
          <Link to="/documents" className="recent__all">
            {t('home.viewAll')}
          </Link>
        </div>
        {recent.isLoading ? (
          <SkeletonRows rows={3} label={t('common.loading')} />
        ) : recent.isError ? (
          <QueryError onRetry={() => void recent.refetch()} />
        ) : (recent.data?.items.length ?? 0) === 0 ? (
          <EmptyState title={t('home.recentEmpty')} />
        ) : (
          <ul className="recent__list">
            {recent.data!.items.map((d) => (
              <li key={d.id}>
                <Link to={`/documents/${d.id}`} className="recent__row">
                  <Avatar name={d.creatorName} userId={d.creatorUserId} hasPhoto={d.creatorHasAvatar} />
                  <div className="recent__meta">
                    <div className="recent__title">{d.summary}</div>
                    <div className="recent__sub">
                      {d.number ?? t(`status.${d.status}`)} · {new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-Math.max(1, Math.round((Date.now() - new Date(d.updatedAt).getTime()) / 86_400_000)), 'day')}
                    </div>
                  </div>
                  <Badge tone={(d.status === 'APPROVED' || d.status === 'PAID') ? 'success' : d.status.startsWith('RETURNED') ? 'danger' : 'neutral'}>{t(`status.${d.status}`)}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
