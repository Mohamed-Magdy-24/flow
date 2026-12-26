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
import { fmtAge } from './part_2';

export function StepAge({ item }: { item: DocumentListItem }) {
  const { t } = useTranslation();
  if (item.deadlineDueAt) {
    const leftH = (new Date(item.deadlineDueAt).getTime() - Date.now()) / 3_600_000;
    return (
      <div className={`kanban-card__age${leftH < 0 ? ' kanban-card__age--over' : ''}`}>
        {leftH < 0 ? t('approvals.pastDue', { age: fmtAge(-leftH) }) : t('approvals.dueIn', { age: fmtAge(leftH) })}
      </div>
    );
  }
  if (!item.stepAssignedAt || item.stepSlaHours === null) return null;
  const ageH = (Date.now() - new Date(item.stepAssignedAt).getTime()) / 3_600_000;
  const overdue = ageH > item.stepSlaHours;
  return (
    <div className={`kanban-card__age${overdue ? ' kanban-card__age--over' : ''}`}>
      {overdue ? t('approvals.overdue', { age: fmtAge(ageH) }) : t('approvals.waiting', { age: fmtAge(ageH) })}
    </div>
  );
}
