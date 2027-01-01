import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, QueryError, SkeletonRows } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import { useAuth } from '../../../shared/auth/AuthContext';
import '.././DocTypeEditorPage.css';
import { useDocTypeEditorController } from './useDocTypeEditorController';
import { DocTypeBasicsCard } from './DocTypeBasicsCard';
import { DocTypeFieldsCard } from './DocTypeFieldsCard';
import { DocTypePdfAndSave } from './DocTypePdfAndSave';
import { DocTypeSlotsAndPlacements } from './DocTypeSlotsAndPlacements';
import { DocTypeStatusesCard } from './DocTypeStatusesCard';
import { DocTypeStepsCard } from './DocTypeStepsCard';

export function DocTypeEditorPage() {
  const { id } = useParams();
  const creating = id === 'new';
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const allowed = can('manageDocuments');
  const list = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes, enabled: allowed });
  const directory = useQuery({ queryKey: ['directory'], queryFn: () => queries.directory(), enabled: allowed });
  const existing = list.data?.items.find((d) => d.id === id);
  const controller = useDocTypeEditorController({ id: id ?? '', creating, allowed, existing });
  const people = directory.data?.items ?? [];
  const roles = profile?.catalog?.roles ?? [];
  const roleName = (r: string) => t(`roles.${r}`, { defaultValue: r });
  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (!controller.state) return list.isError ? <QueryError onRetry={() => { void list.refetch(); }} /> : <SkeletonRows label={t('common.loading')} />;
  const state = controller.state;
  return (
    <>
      <PageHeader title={creating ? t('docadmin.new') : `${state.code} · ${i18n.language === 'ar' ? state.nameAr : state.nameEn}`} subtitle={t('docadmin.subtitle')}
        actions={<>{!creating && <Link to={`/settings/document-types/${id}/canvas`} className="btn btn--secondary btn--sm">{t('canvas.open')}</Link>}<Link to="/settings/document-types" className="btn btn--ghost btn--sm">{t('docadmin.back')}</Link></>} />
      {/* The cards follow the order a paper is built in: the type, what it carries, the files it
          needs, where signatures print, the stages it passes through, its statuses, then save. */}
      <div className="docedit">
        <DocTypeBasicsCard {...controller} existing={existing} creating={creating} roles={roles} people={people} roleName={roleName} />
        <DocTypeFieldsCard {...controller} />
        <DocTypeSlotsAndPlacements {...controller} roles={roles} people={people} roleName={roleName} />
        <DocTypeStepsCard {...controller} existing={existing} creating={creating} roles={roles} people={people} roleName={roleName} />
        <DocTypeStatusesCard {...controller} />
        <DocTypePdfAndSave {...controller} creating={creating} id={id} />
      </div>
    </>
  );
}
