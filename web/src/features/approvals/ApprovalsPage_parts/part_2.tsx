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

export function fmtAge(hours: number): string {
  if (hours < 1) return '<1h';
  if (hours < 48) return `${Math.floor(hours)}h`;
  return `${Math.floor(hours / 24)}d`;
}
