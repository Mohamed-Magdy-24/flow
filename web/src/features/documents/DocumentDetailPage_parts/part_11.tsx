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

export function Handover({ doc }: { doc: DocumentDetail }) {
  const { t } = useTranslation();
  const rows = doc.handover;
  const columns: Column<(typeof rows)[number]>[] = [
    { key: 'action', header: t('detail.columns.action'), render: (r) => t(`detail.kind.${r.kind}`) },
    { key: 'stage', header: t('detail.columns.stage'), render: (r) => (r.step_no ? String(r.step_no) : '') },
    { key: 'by', header: t('detail.columns.by'), render: (r) => r.actor_name },
    { key: 'when', header: t('detail.columns.when'), render: (r) => <DateText value={r.handed_over_at} withTime /> },
    { key: 'reason', header: t('detail.columns.reason'), render: (r) => r.reason ?? '' },
  ];
  return <Card flush>{rows.length ? <Table columns={columns} rows={rows} rowKey={(r) => `${r.handed_over_at}-${r.kind}-${r.step_no}`} /> : <EmptyState title={t('detail.handoverEmpty')} />}</Card>;
}
