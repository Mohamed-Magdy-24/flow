import { iso } from '../../../shared/bidi';

import { useTranslation } from 'react-i18next';

import { Card, EmptyState, Table, type Column } from '../../../design-system/components';

import type { DocumentDetail } from '../../../shared/api/types';

import { DateText } from '../../../shared/DateText';

import { SignatureMark } from './SignatureMark';
import { documentStatusView } from '../documentStatusView';
export function Timeline({ doc }: { doc: DocumentDetail }) {
  const { t } = useTranslation();
  const roleOf = (stepNo: number) => doc.workflowSteps.find((s) => s.stepNo === stepNo)?.roleCode;
  const decided = doc.steps.filter((s) => s.decision);
  const pending =
    documentStatusView(doc.status).inReview && doc.currentStep !== null
      ? [{ step_no: doc.currentStep, revision: doc.revision, decision: null, comment: null, decided_at: null, assignee_name: doc.pendingHolders.map((h) => (h.onBehalfOfName ? `${iso(h.name)} (${t('detail.onBehalfOf', { name: iso(h.onBehalfOfName) })})` : iso(h.name))).join(t('detail.nameSep')) + (doc.pendingHoldersOpen ? t('detail.orAnyoneGranted') : ''), on_behalf_name: null }]
      : [];
  const rows: DocumentDetail['steps'] = [...decided, ...pending];
  const byName = (r: DocumentDetail['steps'][number]) => (!r.decision ? (r.assignee_name ? t('detail.waitingFor', { names: r.assignee_name }) : t('detail.noHolder')) : r.on_behalf_name ? `${iso(r.assignee_name ?? '')} (${t('detail.onBehalfOf', { name: iso(r.on_behalf_name) })})` : r.assignee_name ? iso(r.assignee_name) : '');
  const columns: Column<(typeof rows)[number]>[] = [
    { key: 'stage', header: t('detail.columns.stage'), render: (r) => `${r.step_no} · ${t(`roles.${roleOf(r.step_no) ?? 'standard_user'}`)}` },
    {
      key: 'decision',
      header: t('detail.columns.decision'),
      // Which side of the branch the paper took belongs on the decision line: without it a reader
      // cannot tell why the next stage is the one it is.
      render: (r) => {
        const side = (r as { branch_side?: 'true' | 'false' | null }).branch_side;
        const decision = r.decision ? t(`detail.decision.${r.decision}`) : t('detail.pendingDecision');
        return side ? `${decision} · ${t(`detail.branchSide.${side}`)}` : decision;
      },
    },
    // His section 15: "Signatures appear under the name fields". The mark sits under the name of the
    // person who gave it, in the same cell, instead of in a column of its own.
    { key: 'by', header: t('detail.columns.by'), render: (r) => (
      <div className="detail-by">
        <span>{byName(r)}</span>
        {r.signed ? <SignatureMark documentId={doc.id} stepNo={r.step_no} revision={r.revision} who={r.signer_public_id ?? ''} />
          : r.decision ? <span className="detail-signature__none">{t('detail.notSigned')}</span> : null}
      </div>
    ) },
    { key: 'when', header: t('detail.columns.when'), render: (r) => (r.decided_at ? <DateText value={r.decided_at} withTime /> : '') },
    { key: 'comment', header: t('detail.columns.comment'), render: (r) => r.comment ?? '' },
  ];
  return <Card flush>{rows.length ? <Table columns={columns} rows={rows} rowKey={(r) => `${r.revision}-${r.step_no}-${r.decision ?? 'pending'}`} /> : <EmptyState title={t('detail.timelineEmpty')} />}</Card>;
}
