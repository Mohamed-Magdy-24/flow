import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Avatar, Badge, Card, EmptyState, QueryError, SkeletonRows } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import './PersonProfilePage.css';

/**
 * A colleague's profile, which the new-member notice opens (his section 15). It shows the facts the
 * system already holds: photo, name, Flow ID, department, locations and role. The figures of the
 * monitoring screen appear here only for a viewer who may open that screen, and the server decides
 * that, not this page.
 */
export function PersonProfilePage() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const person = useQuery({ queryKey: ['person', id], queryFn: () => queries.personProfile(id), enabled: Boolean(id) });
  if (person.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (person.isError || !person.data) return <QueryError onRetry={() => { void person.refetch(); }} />;
  const p = person.data;
  const arabic = i18n.language === 'ar';
  const department = (arabic ? p.departmentNameAr : p.departmentNameEn) || p.departmentNameEn || p.departmentNameAr;

  return (
    <>
      <PageHeader title={p.fullName} subtitle={p.jobTitle ?? undefined} />
      <Card className="person__card">
        <Avatar name={p.fullName} userId={p.id} hasPhoto={p.hasAvatar} />
        <dl className="person__facts">
          <div><dt>{t('person.flowId')}</dt><dd>{p.publicId}</dd></div>
          <div><dt>{t('person.department')}</dt><dd>{department ?? t('person.noDepartment')}</dd></div>
          <div><dt>{t('person.locations')}</dt><dd>{p.sites.map((s) => (arabic ? s.nameAr : s.nameEn) || s.code).join(' · ') || '—'}</dd></div>
          <div><dt>{t('person.roles')}</dt><dd className="person__roles">
            {p.roles.map((role) => <Badge key={role} tone="neutral">{t(`roles.${role}`, { defaultValue: role })}</Badge>)}
          </dd></div>
        </dl>
      </Card>
      {p.figures && (
        <Card className="person__card">
          <h2 className="card__title">{t('person.figures')}</h2>
          <dl className="person__facts">
            <div><dt>{t('person.raised')}</dt><dd>{p.figures.counts.raised}</dd></div>
            <div><dt>{t('person.approved')}</dt><dd>{p.figures.counts.approved}</dd></div>
            <div><dt>{t('person.waitingOnThem')}</dt><dd>{p.figures.waitingOnThem}</dd></div>
          </dl>
          <Link className="person__more" to="/monitoring">{t('person.openMonitoring')}</Link>
        </Card>
      )}
      {!p.figures && <EmptyState title={t('person.noFigures')} />}
    </>
  );
}
