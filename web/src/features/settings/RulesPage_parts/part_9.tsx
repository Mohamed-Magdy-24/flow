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
import { ConditionDraft } from './part_7';
import { emptyCondition } from './part_8';

export function termsOf(condition: unknown): ConditionDraft {
  if (!condition || typeof condition !== 'object') return emptyCondition();
  const c = condition as {[key: string]: unknown};
  const mode: 'all' | 'any' = Array.isArray(c.any) ? 'any' : 'all';
  const list = (Array.isArray(c.all) ? c.all : Array.isArray(c.any) ? c.any : [c]) as {[key: string]: unknown}[];
  const terms = list
    .filter((t) => typeof t.fact === 'string')
    .map((t) => ({ fact: String(t.fact), op: String(t.op ?? 'eq'), value: Array.isArray(t.value) ? t.value.join(', ') : t.value === undefined ? '' : String(t.value) }));
  return { mode, terms };
}
