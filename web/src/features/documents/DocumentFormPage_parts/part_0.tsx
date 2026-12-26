import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Card, EmptyState, Input, QueryError, Select, SkeletonRows, Textarea, useToast } from '../../../design-system/components';
import { PersonSelect } from '.././PersonSelect';
import { PageHeader } from '../../../layout/PageHeader';
import { api, newIdempotencyKey } from '../../../shared/api/client';
import { DEFAULT_CURRENCY } from '../../../shared/format';
import { queries } from '../../../shared/api/queries';
import type { DocumentDetail, FormField } from '../../../shared/api/types';
import { ALL_SITES, useAuth } from '../../../shared/auth/AuthContext';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { DateField } from '../../../shared/DateField';
import { parseAmountInput, parseNumberInput } from '../../../shared/numerals';
import { clearDraft, loadDraft, useAutosaveDraft } from '../../../shared/drafts/draft-store';
import { KeyboardNextBar } from '../../../shared/keyboard/KeyboardNextBar';

export class DraftSavedError extends Error {
  constructor(readonly docId: string, readonly reason: unknown) {
    super('draft saved, submit refused');
  }
}
