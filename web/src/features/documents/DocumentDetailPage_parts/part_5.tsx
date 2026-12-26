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

export function WhereNow({ where }: { where: NonNullable<DocumentDetail['where']> }) {
  const { t } = useTranslation();
  const waited = useWaited();
  const names = where.holders.map((h) => (h.onBehalfOfName ? `${iso(h.name)} (${t('detail.onBehalfOf', { name: iso(h.onBehalfOfName) })})` : iso(h.name))).join(t('detail.nameSep'));
  return (
    <Card>
      <h3 className="card__title">{t('tracking.whereNow')}</h3>
      <div style={{ display: 'grid', gap: 'var(--space-1)' }}>
        <strong>{t('tracking.atStage', { step: where.step, role: t(`roles.${where.roleCode}`) })}</strong>
        <span>{where.holders.length > 0 ? t('tracking.heldBy', { names }) : t('tracking.nobody')}</span>
        <span style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{where.hours < 1 ? t('tracking.justNow') : t('tracking.sinceFor', { waited: waited(where.hours) })}</span>
      </div>
    </Card>
  );
}
