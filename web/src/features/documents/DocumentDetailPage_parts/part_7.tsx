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

export function ArchiveLinks({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const query = useQuery({ queryKey: ['archive-by-document', documentId], queryFn: () => queries.archiveByDocument(documentId) });
  const items = query.data?.items ?? [];
  if (items.length === 0) return null;
  return (
    <Card>
      <h3 className="card__title">{t('archive.relatedRecords')}</h3>
      <ul style={{ margin: 0, paddingInline: 'var(--space-4)', display: 'grid', gap: 'var(--space-2)' }}>
        {items.map((i) => (
          <li key={i.id}>
            <Link to={`/archive?open=${i.id}`}>{i.title}</Link>
            <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}> · <bdi>{i.typeCode}</bdi>{i.referenceNo ? <> · <bdi>{i.referenceNo}</bdi></> : null} · <DateFieldValue value={i.docDate} /></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
