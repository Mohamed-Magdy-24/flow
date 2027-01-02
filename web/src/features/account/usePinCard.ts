import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { ApiError } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import { useToast } from '../../design-system/components';
import { useApiError } from '../../shared/hooks/useApiError';

type PinStep = 'idle' | 'set' | 'change';
interface PinView { step: PinStep; password: string; currentPin: string; pin: string }
const INITIAL: PinView = { step: 'idle', password: '', currentPin: '', pin: '' };

export interface PinCardState {
  t: (key: string) => string;
  step: PinStep; password: string; currentPin: string; pin: string;
  setStep: (step: PinStep) => void;
  setPassword: (value: string) => void;
  setCurrentPin: (value: string) => void;
  setPin: (value: string) => void;
  status: { isLoading: boolean; data?: { enabled: boolean; lockedUntil: string | null } };
  reset: () => void;
  save: { mutate: () => void; isPending: boolean };
  change: { mutate: () => void; isPending: boolean };
}

export function usePinCard(): PinCardState {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state, setter } = useViewModelState<PinView>(() => ({ ...INITIAL }));
  const { step, password, currentPin, pin } = state;
  const setStep = setter('step'); const setPassword = setter('password');
  const setCurrentPin = setter('currentPin'); const setPin = setter('pin');
  const status = useQuery({ queryKey: ['pin-status'], queryFn: () => queries.pinStatus() });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['pin-status'] });
  const fail = (error: unknown) => {
    if (error instanceof ApiError && error.code === 'locked') return toast('error', t('account.pinLocked'));
    if (error instanceof ApiError && error.fields?.password === 'wrong') return toast('error', t('account.pinPasswordWrong'));
    if (error instanceof ApiError && error.fields?.currentPin === 'wrong') return toast('error', t('account.pinWrong'));
    if (error instanceof ApiError && error.fields?.pin === 'weak') return toast('error', t('account.pinWeak'));
    return toast('error', apiError(error));
  };
  const reset = () => { setStep('idle'); setPassword(''); setCurrentPin(''); setPin(''); };
  const save = useMutation({
    mutationFn: () => queries.setPin(password, pin),
    onSuccess: async () => { reset(); toast('success', t('account.pinSaved')); await refresh(); },
    onError: fail,
  });
  const change = useMutation({
    mutationFn: () => queries.changePin(currentPin, pin),
    onSuccess: async () => { reset(); toast('success', t('account.pinChanged')); await refresh(); },
    onError: fail,
  });
  return {
    t, step, password, currentPin, pin, setStep, setPassword, setCurrentPin, setPin,
    status: { isLoading: status.isLoading, data: status.data }, reset, save, change,
  };
}
