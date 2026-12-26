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
import { OPS } from './part_3';
import { NO_VALUE_OPS } from './part_4';
import { LIST_OPS } from './part_5';
import { ConditionDraft } from './part_7';

export function toCondition(draft: ConditionDraft): RuleCondition | null {
  const leaves = draft.terms
    .filter((t) => t.fact && t.op)
    .map((t) => {
      if (NO_VALUE_OPS.has(t.op)) return { fact: t.fact, op: t.op };
      const numeric = t.fact === 'paper.amount' || t.fact === 'paper.step';
      if (LIST_OPS.has(t.op)) {
        const parts = t.value.split(',').map((v) => v.trim()).filter(Boolean);
        return { fact: t.fact, op: t.op, value: numeric ? parts.map(Number) : parts };
      }
      return { fact: t.fact, op: t.op, value: numeric && t.value !== '' ? Number(t.value) : t.value };
    });
  if (leaves.length === 0) return null;
  if (leaves.length === 1) return leaves[0] as RuleCondition;
  return draft.mode === 'any' ? { any: leaves as RuleCondition[] } : { all: leaves as RuleCondition[] };
}
