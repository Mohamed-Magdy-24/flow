import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, Input, Select, SkeletonRows, useToast } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { PageHeader } from '../../../layout/PageHeader';
import '.././DocumentListPage.css';
import { queries } from '../../../shared/api/queries';
import { useApiError } from '../../../shared/hooks/useApiError';
import type { DocumentType, SavedFilter } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { DocumentTable } from '.././DocumentTable';
import { PersonSelect } from '.././PersonSelect';
import { useDebouncedCallback } from '../../../shared/hooks/useDebouncedCallback';

export const STATUSES = ['DRAFT', 'IN_REVIEW', 'AT_PURCHASING', 'RETURNED_TO_ADMIN', 'RETURNED', 'APPROVED', 'PAID', 'CANCELLED'] as const;
