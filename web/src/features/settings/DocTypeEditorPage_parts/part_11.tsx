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
import { State } from './part_7';
import { EMPTY_STEP } from './part_8';
import { defaultStatuses } from './part_9';
import { CORE_APPROVAL_KEYS } from './part_10';

export const EMPTY: State = {
  code: '', nameEn: '', nameAr: '', enabled: true, amountRequired: false, minAttachments: 0, requiresSignature: false, allowSelfPayment: false, approvalFields: [...CORE_APPROVAL_KEYS], terminalState: 'APPROVED',
  creatorRoles: ['standard_user'], attachmentSlots: [], signaturePlacements: [], steps: [EMPTY_STEP], fields: [], statuses: defaultStatuses(1),
};
