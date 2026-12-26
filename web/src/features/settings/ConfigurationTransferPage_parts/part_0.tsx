import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, SkeletonRows, Table, useToast, type Column } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api, downloadFile } from '../../../shared/api/client';
import type { ConfigTransferReport, ConfigTransferRow } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import '.././ConfigurationTransferPage.css';
import { DateText } from '../../../shared/DateText';

export const ENTITIES = ['factory', 'department', 'cycle', 'document_type', 'account', 'access', 'budget'] as const;
