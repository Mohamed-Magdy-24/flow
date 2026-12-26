import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Input, Select, SkeletonRows, Textarea, useToast } from '../../../design-system/components';
import { DateField } from '../../../shared/DateField';
import { PageHeader } from '../../../layout/PageHeader';
import { api } from '../../../shared/api/client';
import type { EtaInvoiceState, EtaProfile, EtaSubmission, EtaTaxCode } from '../../../shared/api/types';
import { EtaAttemptsTable } from '.././EtaAttemptsTable';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import '.././EtaPages.css';

export interface LineDraft {
  description: string;
  itemType: 'EGS' | 'GS1';
  itemCode: string;
  unitType: string;
  quantity: string;
  unitPrice: string;
  discountRate: string;
  taxKey: string;
}
