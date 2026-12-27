import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, Dialog, EmptyState, SkeletonRows, Table, useToast, type Column } from '../../../../design-system/components';
import { PageHeader } from '../../../../layout/PageHeader';
import { queries } from '../../../../shared/api/queries';
import type { AutomationAttempt, AutomationDefinition, AutomationRun, AutomationRunDetail, AutomationStep } from '../../../../shared/api/types';
import { useApiError } from '../../../../shared/hooks/useApiError';
import { DateText } from '../../../../shared/DateText';
import { AutomationTabs } from '.././AutomationTabs';
import '.././automation.css';

export function duration(run: AutomationRun, t: (k: string, o?: {[key: string]: unknown}) => string): string {
  if (!run.startedAt) return '—';
  const end = run.finishedAt ? new Date(run.finishedAt).getTime() : Date.now();
  const ms = end - new Date(run.startedAt).getTime();
  if (ms < 1000) return t('automation.runs.durationMs', { value: ms });
  if (ms < 60_000) return t('automation.runs.durationSeconds', { value: Math.round(ms / 1000) });
  return t('automation.runs.durationMinutes', { value: Math.round(ms / 60_000) });
}
