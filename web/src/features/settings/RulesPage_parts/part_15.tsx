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

export function toDraft(r: AccessRule): RuleBody {
  return {
    subject: { ...r.subject },
    action: r.action,
    resource: { ...r.resource },
    effect: r.effect,
    hardDeny: r.hardDeny,
    priority: r.priority,
    note: r.note ?? '',
    // The input wants a local wall-clock value; the API takes an instant.
    expiresAt: r.expiresAt ? new Date(new Date(r.expiresAt).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : null,
  };
}
