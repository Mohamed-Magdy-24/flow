import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Trans } from 'react-i18next';
import { DateText } from '../../../shared/DateText';
import { DateTimeField } from '../../../shared/DateTimeField';
import { Badge, Button, Card, Dialog, EmptyState, Input, QueryError, Select, SkeletonRows, Table, type Column, useToast } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import type { AccessRule, PersonAccessRow, RuleBody, RuleCondition, WhyRow } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import '.././RulesPage.css';

export const ROLE_CODES = [
  'standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant', 'accounts_supervisor',
  'accounts_manager', 'finance_manager', 'treasury_manager', 'treasury_officer', 'cfo', 'gm',
  'purchasing_manager', 'purchasing_officer', 'system_admin', 'administrator',
];
