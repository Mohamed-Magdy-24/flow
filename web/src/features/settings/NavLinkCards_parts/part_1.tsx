import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Select, Table, Textarea, useToast, type Column } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { AdminDocType, IntegrationDetail, IntegrationSource } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';

export function parseFieldMap(text: string): {[key: string]: string} {
  const map: {[key: string]: string} = {};
  for (const line of text.split('\n')) {
    const at = line.indexOf('=');
    if (at <= 0) continue;
    const from = line.slice(0, at).trim();
    const to = line.slice(at + 1).trim();
    if (from && to) map[from] = to;
  }
  return map;
}
