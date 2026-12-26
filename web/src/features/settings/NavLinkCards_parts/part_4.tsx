import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Select, Table, Textarea, useToast, type Column } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { AdminDocType, IntegrationDetail, IntegrationSource } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';

export function statusOptions(type: AdminDocType | undefined, lang: string): { code: string; label: string }[] {
  if (!type) return [];
  return type.statuses.map((s) => ({
    code: s.code,
    label: (lang === 'ar' ? s.nameAr ?? s.nameEn : s.nameEn ?? s.nameAr) ?? s.code,
  }));
}
