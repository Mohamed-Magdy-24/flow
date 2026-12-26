import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, EmptyState, IconButton, Input, QueryError, Select, SkeletonRows, useToast } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { AdminDocType, AdminStep, AttachmentSlot, FormField, SignaturePlacement } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import i18next from '../../../i18n';
import '.././DocTypeEditorPage.css';
import { PdfTemplatePanel } from '.././PdfTemplatePanel';
import { StatusLabel } from './part_5';
import { EditorField } from './part_6';

export interface State {
  code: string;
  nameEn: string;
  nameAr: string;
  enabled: boolean;
  amountRequired: boolean;
  minAttachments: number;
  requiresSignature: boolean;
  allowSelfPayment: boolean;
  approvalFields: string[];
  terminalState: 'APPROVED' | 'AT_PURCHASING';
  creatorRoles: string[];
  attachmentSlots: AttachmentSlot[];
  signaturePlacements: SignaturePlacement[];
  steps: AdminStep[];
  fields: EditorField[];
  statuses: StatusLabel[];
}
