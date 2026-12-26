import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, PasswordInput, useToast } from '../../../design-system/components';
import { ApiError, api } from '../../../shared/api/client';
import { useApiError } from '../../../shared/hooks/useApiError';
import { DateText } from '../../../shared/DateText';

export interface TotpStatus {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
  enrollmentPending: boolean;
}
