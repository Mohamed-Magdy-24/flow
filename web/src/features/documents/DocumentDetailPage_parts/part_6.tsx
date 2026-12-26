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

export function TrailCard({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const waited = useWaited();
  const query = useQuery({ queryKey: ['tracking-trail', documentId], queryFn: () => queries.trackingTrail(documentId) });
  const events = query.data?.events ?? [];
  if (events.length === 0) return null;
  return (
    <Card>
      <h3 className="card__title">{t('tracking.trailTitle')}</h3>
      <ol style={{ margin: 0, paddingInline: 'var(--space-4)', display: 'grid', gap: 'var(--space-2)' }}>
        {events.map((e, i) => (
          <li key={i}>
            <strong>{t(`tracking.kind.${e.kind}`)}</strong>
            {e.step !== null ? <span> · {t('tracking.stepN', { step: e.step })}</span> : null}
            {e.actor ? <span> · {e.actor}</span> : null}
            {e.side ? <span> · <em>{t(`canvas.branch.${e.side}`)}</em></span> : null}
            <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}> · <DateText value={e.at} withTime />{i > 0 && e.gapHours > 0 ? ` · ${t('tracking.afterGap', { waited: waited(e.gapHours) })}` : ''}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
