import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Select, Table, Textarea, useToast, type Column } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import type { AdminDocType, IntegrationDetail, IntegrationSource } from '../../../shared/api/types';
import { useApiError } from '../../../shared/hooks/useApiError';

export const fieldMapText = (map: {[key: string]: string}): string => Object.entries(map).map(([from, to]) => `${from}=${to}`).join('\n');
