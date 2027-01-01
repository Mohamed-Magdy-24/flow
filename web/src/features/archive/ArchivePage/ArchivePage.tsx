import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { PageHeader } from '../../../layout/PageHeader';
import { NavisionArchive } from '../NavisionArchive';
import { ArchiveLocalView } from '../ArchiveLocalView';
import { useArchivePage } from '../useArchivePage';
import { RuleDialog } from './RuleDialog';
import { AddDialog } from './AddDialog';
import { siteFilterAfterAdd } from '../archiveAddTarget';
import { DetailDialog } from './DetailDialog';
export function ArchivePage() {
  const { t } = useTranslation();
  const state = useArchivePage();
  // Year, month and day are gone: his words are that a date range says the same thing with less to
  // read (a link with a year, a month and a day is three boxes that must agree). The range stays.
  const filtered = ['q', 'type', 'date_from', 'date_to', 'mine', 'has_files']
    .some((key) => state.params.get(key)) || Boolean(state.siteFilter);
  return (
    <>
      <FactoryScope />
      <PageHeader title={t('archive.title')} subtitle={t('archive.subtitle')} actions={
        <>
          {state.can('archiveManage') && <Button variant="secondary"
            onClick={() => state.setRuleOpen(true)}>{t('archive.ruleButton')}</Button>}
          {state.can('archiveUpload') && <Button onClick={() => state.setAddOpen(true)}>
            <Plus size={15} />{t('archive.add')}</Button>}
        </>
      } />
      <div className="archive-tabs" role="tablist">
        <Button type="button" variant={state.tab === 'local' ? 'primary' : 'secondary'}
          onClick={() => state.setTab('local')}>{t('archive.tabLocal')}</Button>
        <Button type="button" variant={state.tab === 'navision' ? 'primary' : 'secondary'}
          onClick={() => state.setTab('navision')}>{t('archive.tabNavision')}</Button>
      </div>
      {state.tab === 'navision' ? <NavisionArchive /> : (
        <ArchiveLocalView params={state.params} profile={state.profile} can={state.can}
          siteFilter={state.siteFilter} update={state.update}
          debouncedUpdate={state.debouncedUpdate} query={state.query}
          filtered={filtered} setOpenId={state.setOpenId} setParams={state.setParams} />
      )}
      {state.ruleOpen && <RuleDialog onClose={() => state.setRuleOpen(false)} />}
      {state.addOpen && <AddDialog onClose={() => state.setAddOpen(false)}
        onDone={(createdSiteId) => {
          state.setAddOpen(false);
          // A record filed under another location was invisible at once: the list is filtered to the
          // active one. Follow the record there, then refetch.
          const nextSite = siteFilterAfterAdd(state.siteFilter, createdSiteId);
          if (nextSite) state.update('site_id', nextSite);
          void state.queryClient.invalidateQueries({ queryKey: ['archive'] });
        }} />}
      {state.openId && <DetailDialog id={state.openId} onClose={() => state.setOpenId(null)}
        onChanged={() => { state.setOpenId(null); void state.queryClient.invalidateQueries({ queryKey: ['archive'] }); }} />}
    </>
  );
}
