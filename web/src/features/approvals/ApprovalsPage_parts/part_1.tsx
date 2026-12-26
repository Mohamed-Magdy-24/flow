import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { CheckCircle2, Check, List, Columns3, Plus, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Avatar, Badge, Button, Card, Dialog, EmptyState, SkeletonRows, useToast } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { PageHeader } from '../../../layout/PageHeader';
import { api, fetchBlobUrl } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import { appLocale, formatAmount } from '../../../shared/format';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import type { DocumentListItem } from '../../../shared/api/types';
import { DocumentTable } from '../../documents/DocumentTable';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignaturePad, type SignatureValue } from '../../documents/SignaturePad';
import '.././ApprovalsPage.css';
import { StepDots } from './part_0';
import { StepAge } from './part_3';

export function DocCard({ doc, stageTotal, typeName }: { doc: DocumentListItem; stageTotal: number; typeName: (code: string) => string }) {
  const { t, i18n } = useTranslation();
  return (
    <article className="kanban-card">
      <div className="kanban-card__head">
        <Avatar name={doc.creatorName} userId={doc.creatorUserId} hasPhoto={doc.creatorHasAvatar} />
        <div className="kanban-card__meta">
          <div className="kanban-card__title" title={doc.summary}>{doc.summary}</div>
          <div className="kanban-card__sub">
            {typeName(doc.typeCode)}
            {doc.number ? (
              <>
                {' · '}
                <Link to={`/documents/${doc.id}`} className="doc-number-link">{doc.number}</Link>
              </>
            ) : ''}
          </div>
        </div>
      </div>
      <StepDots step={doc.currentStep} total={doc.stepTotal ?? stageTotal} />
      <div className="kanban-card__count">
        {t('approvals.stepOf', { n: doc.currentStep ?? 0, total: doc.stepTotal ?? stageTotal })}
        {doc.amount ? ` · ${formatAmount(doc.amount, doc.currency ?? null, appLocale(i18n.language))}` : ''}
      </div>
      <StepAge item={doc} />
      <Link to={`/documents/${doc.id}`} className="kanban-card__action">
        <Check size={14} />
        {t('approvals.open')}
      </Link>
    </article>
  );
}
