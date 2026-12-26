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

export function StepDots({ step, total }: { step: number | null; total: number }) {
  const current = step ?? 0;
  return (
    <div className="kanban-card__dots" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`dot${i < current - 1 ? ' dot--done' : i === current - 1 ? ' dot--now' : ''}`}>
          {i < current - 1 ? <Check size={9} /> : null}
        </span>
      ))}
    </div>
  );
}
