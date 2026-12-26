import { iso } from '../../../shared/bidi';
import { PaperCard } from '../../tracking/PaperCard';
import { MovementsCard } from '../../tracking/MovementsCard';
import { FlowView } from '.././FlowView';
import { CycleMap } from '.././CycleMap';
import { LiveCycleGraph } from '.././LiveCycleGraph';
import { FieldsNotShared } from '.././FieldsNotShared';
import { LinkedPapersCard } from '.././LinkedPapersCard';
import { useWaited } from '../../tracking/TrackingPage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useAuth } from '../../../shared/auth/AuthContext';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, SkeletonRows, Table, Tabs, Textarea, useToast, type Column } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api, ApiError, downloadFile, fetchBlobUrl } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail, DocumentStatusEntry, FieldDefinition } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';
import { appLocale, formatAmount } from '../../../shared/format';
import { DateFieldValue, DateText } from '../../../shared/DateText';
import { Badge } from '../../../design-system/components';
import { StatusBadge } from '.././StatusBadge';
import { Avatar } from '../../../design-system/components/Avatar/Avatar';
import '.././DocumentDetailPage.css';
import { AttachmentsPanel } from '.././AttachmentsPanel';
import { ChatPanel } from '.././ChatPanel';
import { PersonSelect } from '.././PersonSelect';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '.././SignaturePad';
import { OpenReceiptsCard } from '.././OpenReceiptsCard';
import { ReferencesCard, SystemUpdates } from '.././ReferenceCard';
import { SignatureMark } from './part_9';

export function Timeline({ doc }: { doc: DocumentDetail }) {
  const { t } = useTranslation();
  const roleOf = (stepNo: number) => doc.workflowSteps.find((s) => s.stepNo === stepNo)?.roleCode;
  const decided = doc.steps.filter((s) => s.decision);
  const pending =
    doc.status === 'IN_REVIEW' && doc.currentStep !== null
      ? [{ step_no: doc.currentStep, revision: doc.revision, decision: null, comment: null, decided_at: null, assignee_name: doc.pendingHolders.map((h) => (h.onBehalfOfName ? `${iso(h.name)} (${t('detail.onBehalfOf', { name: iso(h.onBehalfOfName) })})` : iso(h.name))).join(t('detail.nameSep')) + (doc.pendingHoldersOpen ? t('detail.orAnyoneGranted') : ''), on_behalf_name: null }]
      : [];
  const rows: DocumentDetail['steps'] = [...decided, ...pending];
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
    { key: 'by', header: t('detail.columns.by'), render: (r) => (!r.decision ? (r.assignee_name ? t('detail.waitingFor', { names: r.assignee_name }) : t('detail.noHolder')) : r.on_behalf_name ? `${iso(r.assignee_name ?? '')} (${t('detail.onBehalfOf', { name: iso(r.on_behalf_name) })})` : r.assignee_name ? iso(r.assignee_name) : '') },
    { key: 'when', header: t('detail.columns.when'), render: (r) => (r.decided_at ? <DateText value={r.decided_at} withTime /> : '') },
    { key: 'comment', header: t('detail.columns.comment'), render: (r) => r.comment ?? '' },
    {
      key: 'signature',
      header: t('detail.columns.signature'),
      render: (r) => (r.signed ? <SignatureMark documentId={doc.id} stepNo={r.step_no} revision={r.revision} who={[r.signer_name || r.assignee_name, r.signer_public_id].filter(Boolean).join(' · ')} /> : <span className="detail-signature__none">{t('detail.notSigned')}</span>),
    },
  ];
  return <Card flush>{rows.length ? <Table columns={columns} rows={rows} rowKey={(r) => `${r.revision}-${r.step_no}-${r.decision ?? 'pending'}`} /> : <EmptyState title={t('detail.timelineEmpty')} />}</Card>;
}
