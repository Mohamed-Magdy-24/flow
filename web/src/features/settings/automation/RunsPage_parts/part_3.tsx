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

export function didLine(
  step: AutomationStep,
  attempt: AutomationAttempt | undefined,
  t: (k: string, o?: {[key: string]: unknown}) => string,
): { node: ReactNode; title: string | undefined; isCall: boolean } {
  const request = (attempt?.request ?? null) as {[key: string]: unknown} | null;
  const method = request && typeof request.method === 'string' ? request.method : '';
  const url = request && typeof request.url === 'string' ? request.url : '';
  // The body travels with the address: "what did it send" is the address and the fields in it, and a
  // person checking an automation against an outside system needs both on the same line.
  if (method || url) {
    const body = request && request.body !== undefined ? ` ${JSON.stringify(request.body)}` : '';
    const wire = `${method} ${url}${body}`.trim();
    return { node: wire, title: wire, isCall: true };
  }
  if (step.nodeKind === 'wait') {
    const until = (request && typeof request.until === 'string' ? request.until : null) ?? step.waitUntil;
    if (!until) return { node: String(t('automation.runs.didWaitShort')), title: undefined, isCall: false };
    // The sentence keeps its own order and the date arrives as a run, not as words inside it.
    return {
      node: <Trans i18nKey="automation.runs.didWait" components={{ date: <DateText value={until} withTime /> }} />,
      title: undefined,
      isCall: false,
    };
  }
  if (step.output && typeof step.output.paperId === 'string') return { node: String(t('automation.runs.didRaisePaper')), title: undefined, isCall: false };
  if (step.nodeKind === 'trigger') return { node: String(t('automation.runs.didStart')), title: undefined, isCall: false };
  return { node: String(t('automation.runs.didNothing')), title: undefined, isCall: false };
}
