import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, QueryError, SkeletonRows } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import { useAuth } from '../../../shared/auth/AuthContext';
import '.././DocTypeEditorPage.css';
import { useDocTypeEditorController } from './useDocTypeEditorController';
import { DocTypeBasicsAndSteps } from './DocTypeBasicsAndSteps';
import { DocTypeSlotsAndPlacements } from './DocTypeSlotsAndPlacements';
import { DocTypeStatusesFieldsAndSave } from './DocTypeStatusesFieldsAndSave';

export function DocTypeEditorPage() {
  const { id } = useParams();
  const creating = id === 'new';
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const allowed = can('manageDocuments');
  const list = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes, enabled: allowed });
  const directory = useQuery({ queryKey: ['directory'], queryFn: () => api<{ items: { id: string; fullName: string }[] }>('/directory'), enabled: allowed });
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
      <div className="docedit">
        <DocTypeBasicsAndSteps {...controller} existing={existing} creating={creating} roles={roles} people={people} roleName={roleName} />
        <DocTypeSlotsAndPlacements {...controller} roles={roles} people={people} roleName={roleName} />
        <DocTypeStatusesFieldsAndSave {...controller} creating={creating} id={id} />
      </div>
    </>
  );
}
