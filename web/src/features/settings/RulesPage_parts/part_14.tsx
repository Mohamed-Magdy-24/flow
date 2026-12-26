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
import { termsOf } from './part_9';

export function describeCondition(condition: unknown, t: (key: string) => string, midSentence = false): string {
  const draft = termsOf(condition);
  const joiner = draft.mode === 'any' ? ' or ' : ' and ';
  return draft.terms
    .map((term) => {
      const label = t(`rules.fact.${term.fact}`);
      const fact = midSentence ? label.charAt(0).toLowerCase() + label.slice(1) : label;
      const op = t(`rules.op.${term.op}`);
      return NO_VALUE_OPS.has(term.op) ? `${fact} ${op}` : `${fact} ${op} ${term.value}`;
    })
    .join(joiner);
}
