import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useToast } from '../../design-system/components';
import { useApiError } from '../../shared/hooks/useApiError';
import type { Enrollment } from './TwoFactorCard';

type TwoFactorStep = 'idle' | 'enroll' | 'confirm' | 'codes' | 'disable' | 'regenerate';
interface TwoFactorView {
  step: TwoFactorStep; password: string; code: string;
  enrollment: Enrollment | null; recoveryCodes: string[];
}
const INITIAL_TWO_FACTOR: TwoFactorView = {
  step: 'idle', password: '', code: '', enrollment: null, recoveryCodes: [],
};

export function useTwoFactorCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState<TwoFactorView>(() => ({ ...INITIAL_TWO_FACTOR, recoveryCodes: [] }));
  const { step, password, code, enrollment, recoveryCodes } = state;
  const setStep = setter('step'); const setPassword = setter('password'); const setCode = setter('code');
  const setEnrollment = setter('enrollment'); const setRecoveryCodes = setter('recoveryCodes');
  const status = useQuery({ queryKey: ['totp-status'], queryFn: () => queries.totpStatus() });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['totp-status'] });
  const fail = (error: unknown) => {
    if (error instanceof ApiError && error.fields?.password === 'wrong') {
      return toast('error', t('account.twoFactorPasswordWrong'));
    }
    if (error instanceof ApiError && error.fields?.code === 'wrong') {
      return toast('error', t('account.twoFactorCodeWrong'));
    }
    if (error instanceof ApiError && error.fields?.code === 'enrollment_expired') {
      setStep('idle'); setEnrollment(null);
      return toast('error', t('account.twoFactorEnrollmentExpired'));
    }
    return toast('error', apiError(error));
  };
  const reset = () => {
    setStep('idle'); setPassword(''); setCode(''); setEnrollment(null);
  };
  const begin = useMutation({
    mutationFn: () => queries.totpEnroll(password),
    onSuccess: (result) => { setEnrollment(result); setPassword(''); setStep('confirm'); },
    onError: fail,
  });
  const confirm = useMutation({
    mutationFn: () => queries.totpConfirm(code.trim()),
    onSuccess: async (result) => {
      setRecoveryCodes(result.recoveryCodes); setEnrollment(null); setCode(''); setStep('codes');
      toast('success', t('account.twoFactorEnabled')); await refresh();
    },
    onError: fail,
  });
  const disable = useMutation({
    mutationFn: () => queries.totpDisable(password, code.trim()),
    onSuccess: async () => {
      reset(); toast('success', t('account.twoFactorDisabled')); await refresh();
      await queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: fail,
  });
  const regenerate = useMutation({
    mutationFn: () => queries.totpRecoveryCodes(password, code.trim()),
    onSuccess: async (result) => {
      setRecoveryCodes(result.recoveryCodes); setPassword(''); setCode(''); setStep('codes'); await refresh();
    },
    onError: fail,
  });
  return {
    t, step, setStep, password, setPassword, code, setCode, enrollment,
    recoveryCodes, setRecoveryCodes, status, reset, begin, confirm, disable, regenerate,
  };
}
