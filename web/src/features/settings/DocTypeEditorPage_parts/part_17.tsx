import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Card, EmptyState, IconButton, Input, QueryError, Select, SkeletonRows, useToast } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { AdminDocType, AdminStep, AttachmentSlot, FormField, SignaturePlacement } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import i18next from '../../../i18n';
import '.././DocTypeEditorPage.css';
import { PdfTemplatePanel } from '.././PdfTemplatePanel';
import { ARABIC_LATIN } from './part_15';
import { LATIN } from './part_16';

export function keyFromLabel(label: string): string {
  const cleaned = label.normalize('NFKD').replace(/[^\p{Letter}\p{Number}\s]/gu, ' ').trim();
  // Every letter is transliterated, not just the first of each word: a label typed only in Arabic must
  // produce a key that is different from the next Arabic label, or the duplicate-key rule kills Save again
  // with a new cause and the same silence.
  const words = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (LATIN.test(w) ? w : [...w].map((ch) => ARABIC_LATIN[ch] ?? (/[0-9]/.test(ch) ? ch : '')).join('')))
    .filter((w) => w.length > 0);
  if (words.length === 0) return '';
  const camel = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0]!.toUpperCase() + w.slice(1).toLowerCase())).join('');
  // A key starts with a letter: "1st approver" loses its leading digit rather than producing 1stApprover.
  const ascii = camel.replace(/[^a-zA-Z0-9]/g, '').replace(/^[^a-zA-Z]+/, '');
  return ascii ? ascii[0]!.toLowerCase() + ascii.slice(1) : '';
}
