import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { useToast } from '../../design-system/components';
import { queries } from '../../shared/api/queries';
import { useApiError } from '../../shared/hooks/useApiError';

export interface AnnounceState { open: boolean; siteId: string; departmentId: string; title: string; body: string }
export const closedAnnounce: AnnounceState = { open: false, siteId: '', departmentId: '', title: '', body: '' };

/**
 * The announcement composer's state and send. His section 21: an audience of a location or every
 * location, a department or every department, then the subject and the message.
 */
export function useAnnouncement() {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const { state, patch } = useViewModelState<AnnounceState>(closedAnnounce);
  const send = useMutation({
    mutationFn: () => queries.announce({
      title: state.title.trim(), body: state.body.trim(),
      ...(state.siteId ? { siteIds: [state.siteId] } : {}),
      ...(state.departmentId ? { departmentIds: [state.departmentId] } : {}),
    }),
    onSuccess: (r) => { patch(closedAnnounce); toast('success', t('granular.announced', { count: r.sent })); },
    onError: (e) => toast('error', apiError(e)),
  });
  return { announce: state, patchAnnounce: patch, sendAnnounce: send };
}
