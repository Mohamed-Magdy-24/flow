import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card, EmptyState, SkeletonRows, Stat } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { DocumentTable } from '../documents/DocumentTable';

const one = () => new URLSearchParams({ page: '1', page_size: '1' });

export function HomePage() {
  const { t } = useTranslation();
  const { profile, activeSite } = useAuth();
  const approver = (profile?.roles ?? []).some((r) => r !== 'standard_user');

  const awaiting = useQuery({ queryKey: ['inbox-count', activeSite], queryFn: () => queries.inbox(one(), activeSite), enabled: approver });
  const review = useQuery({ queryKey: ['home-review', activeSite], queryFn: () => queries.documents(new URLSearchParams({ status: 'IN_REVIEW', scope: 'mine', page: '1', page_size: '1' }), activeSite) });
  const returned = useQuery({ queryKey: ['home-returned', activeSite], queryFn: () => queries.documents(new URLSearchParams({ status: 'RETURNED', scope: 'mine', page: '1', page_size: '1' }), activeSite) });
  const recent = useQuery({ queryKey: ['home-recent', activeSite], queryFn: () => queries.documents(new URLSearchParams({ scope: 'mine', page: '1', page_size: '5' }), activeSite) });

  const open = (review.data?.total ?? 0) + (returned.data?.total ?? 0);
  return (
    <>
      <PageHeader
        title={t('home.greeting', { name: profile?.fullName.split(' ')[0] ?? '' })}
        subtitle={t('home.subtitle', { awaiting: awaiting.data?.total ?? 0, mine: open })}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))', gap: 'var(--space-4)' }}>
        {approver && (
          <Link to="/approvals">
            <Stat label={t('home.awaiting')} value={awaiting.data?.total ?? '-'} />
          </Link>
        )}
        <Link to="/documents?status=IN_REVIEW">
          <Stat label={t('home.inReview')} value={review.data?.total ?? '-'} />
        </Link>
        <Link to="/documents?status=RETURNED">
          <Stat label={t('home.returned')} value={returned.data?.total ?? '-'} />
        </Link>
      </div>
      <Card flush>
        <h3 className="card__title" style={{ padding: 'var(--space-5) var(--space-5) 0' }}>
          {t('home.recent')}
        </h3>
        {recent.isLoading ? (
          <SkeletonRows rows={3} label={t('common.loading')} />
        ) : recent.isError ? (
          <EmptyState tone="error" title={t('errors.unknown')} />
        ) : (
          <DocumentTable data={recent.data!} emptyTitle={t('home.recentEmpty')} />
        )}
      </Card>
    </>
  );
}
