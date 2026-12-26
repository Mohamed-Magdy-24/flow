import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Link2, Paperclip, Plus, Trash2, Unlink, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Card, Dialog, EmptyState, Input, Pager, Select, SkeletonRows, Table, Textarea, useToast, type Column } from '../../../design-system/components';
import { FactoryScope } from '../../../layout/FactoryScope';
import { DateField } from '../../../shared/DateField';
import { PageHeader } from '../../../layout/PageHeader';
import { downloadFile } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { ArchiveItem } from '../../../shared/api/types';
import { ALL_SITES, useAuth } from '../../../shared/auth/AuthContext';
import { DateFieldValue, DateText } from '../../../shared/DateText';
import { useApiError } from '../../../shared/hooks/useApiError';
import { NavisionArchive } from '.././NavisionArchive';
import '.././ArchivePage.css';
import { useDebouncedCallback } from '../../../shared/hooks/useDebouncedCallback';

export const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
