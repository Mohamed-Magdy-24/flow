import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, Input, Select, useToast } from '../../../design-system/components';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { OUTBOUND_DESTINATIONS_KEY, destinationApi } from './destinationApi';
import { DESTINATION_PURPOSES, DestinationPurpose } from './destinationDto';
import { DestinationBlockedReason, DestinationStatusBadge } from './DestinationStatusBadge';

/**
 * Asking for one address to be approved before anything is saved against it.
 * The answer is the registry row itself, so the person sees at once whether
 * it is waiting, already approved, or was revoked.
 */
export function DestinationRequestForm({
  defaultPurpose = DestinationPurpose.Manual,
}: {
  defaultPurpose?: DestinationPurpose;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const fieldErrors = useFieldErrors();
  const queryClient = useQueryClient();
  const { state: { refusal }, setter } = useViewModelState<{ refusal: { [field: string]: string } }>(() => ({ refusal: {} }));
  const setRefusal = setter('refusal');
  // The fields are read once, on submit, and the answer is the mutation's
  // own result — no field needs a re-render while it is being typed.
  const request = useMutation({
    mutationFn: (form: FormData) =>
      destinationApi.request({
        url: String(form.get('url') ?? '').trim(),
        purpose: String(form.get('purpose') ?? defaultPurpose) as DestinationPurpose,
        note: String(form.get('note') ?? '').trim() || null,
      }),
    onSuccess: async (destination) => {
      toast('success', t(`destinations.requested.${destination.status}`));
      await queryClient.invalidateQueries({ queryKey: OUTBOUND_DESTINATIONS_KEY });
    },
    onError: (error) => { setRefusal(fieldErrors(error)); toast('error', apiError(error)); },
  });

  return (
    <form
      className="integrations__grid"
      onSubmit={(event) => {
        event.preventDefault();
        setRefusal({}); request.mutate(new FormData(event.currentTarget));
      }}
    >
      <Input
        label={t('destinations.url')}
        hint={t('destinations.urlHint')}
        name="url"
        defaultValue=""
        dir="ltr"
        maxLength={2000}
        required
        error={refusal.url}
      />
      <Select
        label={t('destinations.purpose')}
        name="purpose"
        defaultValue={defaultPurpose}
        required
      >
        {DESTINATION_PURPOSES.map((kind) => (
          <option key={kind} value={kind}>
            {t(`destinations.purposeKind.${kind}`)}
          </option>
        ))}
      </Select>
      <Input
        label={t('destinations.note')}
        name="note"
        defaultValue=""
        maxLength={500}
        optional
        error={refusal.note}
      />
      <Button type="submit" loading={request.isPending}>
        {t('destinations.request')}
      </Button>
      {request.data && (
        <p className="integrations__row">
          <span dir="ltr" className="integrations__code">{request.data.label}</span>
          <DestinationStatusBadge status={request.data.status} />
          <DestinationBlockedReason status={request.data.status} />
        </p>
      )}
    </form>
  );
}
