import { CheckCircle2, Columns3, List, Plus, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, SkeletonRows } from '../../../design-system/components';
import { DocumentTable } from '../../documents/DocumentTable';
import { queries } from '../../../shared/api/queries';
import type { DocumentListItem } from '../../../shared/api/types';
import { DocCard } from './DocCard';
export function ReturnedToRelay({ docs }: { docs: DocumentListItem[] }) {
  const { t } = useTranslation();
  return <Card className="approvals-relay">
    <div className="approvals-relay__head"><RotateCcw size={15} /><strong>{t('approvals.returnedToRelay')}</strong><Badge tone="warning">{docs.length}</Badge></div>
    <p className="approvals-relay__note">{t('approvals.returnedToRelayNote')}</p>
    <ul className="approvals-relay__list">{docs.map((doc) => <li key={doc.id}>
      <Link to={`/documents/${doc.id}`} className="doc-number-link">{doc.number ?? t('approvals.noNumberYet')}</Link><span>{doc.summary}</span>
    </li>)}</ul>
  </Card>;
}

type Props = {
  roles: string[];
  byStage: Map<number, DocumentListItem[]>;
  loading: boolean;
  error: boolean;
  approvedTotal?: number;
  onRetry: () => void;
  typeName: (code: string) => string;
};

export function ApprovalKanban({ roles, byStage, loading, error, approvedTotal, onRetry, typeName }: Props) {
  const { t } = useTranslation();
  return <div className="kanban">
    {roles.map((role, index) => {
      const stage = index + 1;
      const docs = byStage.get(stage) ?? [];
      return <section key={role} className="kanban-col">
        <header className="kanban-col__head"><span className="kanban-col__num">{stage}</span><span className="kanban-col__name">{t(`roles.${role}`)}</span>{!loading && !error && <span className="kanban-col__count">{docs.length}</span>}</header>
        <div className="kanban-col__body">{loading ? <SkeletonRows rows={1} label={t('common.loading')} /> : error ? <button type="button" onClick={onRetry}>{t('common.retry')}</button> : docs.length === 0 ? <div className="kanban-col__empty">{t('approvals.noDocs')}</div> : docs.map((doc) => <DocCard key={doc.id} doc={doc} stageTotal={roles.length} typeName={typeName} />)}</div>
      </section>;
    })}
    <section className="kanban-col kanban-col--final">
      <header className="kanban-col__head"><span className="kanban-col__num kanban-col__num--done"><CheckCircle2 size={14} /></span><span className="kanban-col__name">{t('status.APPROVED')}</span>{approvedTotal !== undefined && <span className="kanban-col__count">{approvedTotal}</span>}</header>
      <div className="kanban-col__body"><Badge tone="success">{t('approvals.readyToPay')}</Badge><p className="kanban-col__note">{t('approvals.finalNote')}</p>
        <Link to="/documents/all?status=APPROVED" className="kanban-card__action kanban-card__action--ghost"><Plus size={14} />{t('approvals.viewApproved')}</Link>
      </div>
    </section>
  </div>;
}

type InboxData = Awaited<ReturnType<typeof queries.inbox>>;

export function ApprovalInboxList({ data, loading, error, selected, bulkAllowed, checkingSignature, onRetry, onPage, onToggle, onToggleAll, onApprove, onClear }: {
  data?: InboxData; loading: boolean; error: boolean; selected: Set<string>; bulkAllowed: boolean; checkingSignature: boolean;
  onRetry: () => void; onPage: (page: number) => void; onToggle: (id: string) => void; onToggleAll: (ids: string[], selected: boolean) => void;
  onApprove: () => void; onClear: () => void;
}) {
  const { t } = useTranslation();
  return <Card flush>
    {loading ? <SkeletonRows label={t('common.loading')} /> : error ? <EmptyState tone="error" title={t('errors.unknown')} action={<Button variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>} /> : <>
      {selected.size > 0 && <div className="bulkbar">
        <span>{t('approvals.selected', { count: selected.size })}</span>
        <Button loading={checkingSignature} onClick={onApprove}>{t('approvals.approveSelected')}</Button>
        <Button variant="ghost" onClick={onClear}>{t('approvals.clearSelection')}</Button>
      </div>}
      {data && <DocumentTable data={data} emptyTitle={t('approvals.empty')} onPage={onPage} selection={bulkAllowed ? { selected, onToggle, onToggleAll } : undefined} />}
    </>}
  </Card>;
}

export function ApprovalsViewTabs({ view, onView }: { view: string; onView: (view: string) => void }) {
  const { t } = useTranslation();
  return <div className="viewtabs">
    <button type="button" className={`viewtabs__tab${view === 'pipeline' ? ' is-active' : ''}`} onClick={() => onView('pipeline')}>
      <Columns3 size={15} />
      {t('approvals.pipeline')}
    </button>
    <button type="button" className={`viewtabs__tab${view === 'list' ? ' is-active' : ''}`} onClick={() => onView('list')}>
      <List size={15} />
      {t('approvals.list')}
    </button>
  </div>;
}
