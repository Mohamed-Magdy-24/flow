import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { useTranslation } from 'react-i18next';
import { Badge, Button, useToast } from '../../../design-system/components';
import { useApiError } from '../../../shared/hooks/useApiError';
import { OUTBOUND_DESTINATIONS_KEY, destinationApi } from './destinationApi';
import { DestinationStatus, type OutboundDestinationDto } from './destinationDto';
import { DestinationStatusBadge } from './DestinationStatusBadge';
import { PrivateNetworkApproval } from './PrivateNetworkApproval';

/**
 * One registry row as the approver decides it. Approving an address that may
 * resolve inside the local network takes a separate acknowledgement: the
 * approver says, in so many words, that Flow may dial inside the network
 * for this exact scheme, host, port and base path.
 */
export function DestinationAdminRow({ destination }: { destination: OutboundDestinationDto }) {
  const { t } = useTranslation();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const { state: decision, patch: patchDecision } = useViewModelState({ allowPrivate: destination.allowPrivate, acknowledged: false });
  const { allowPrivate, acknowledged } = decision;

  const refresh = async () => {
    toast('success', t('destinations.decided'));
    await queryClient.invalidateQueries({ queryKey: OUTBOUND_DESTINATIONS_KEY });
  };
  const approve = useMutation({
    mutationFn: () => destinationApi.approve(destination.id, allowPrivate),
    onSuccess: refresh,
    onError: (error) => toast('error', apiError(error)),
  });
  const revoke = useMutation({
    mutationFn: () => destinationApi.revoke(destination.id),
    onSuccess: refresh,
    onError: (error) => toast('error', apiError(error)),
  });

  const decided = destination.status === DestinationStatus.Approved;
  const approveBlocked = allowPrivate && !acknowledged;
  return (
    <li>
      <span dir="ltr" className="integrations__code">{destination.label}</span>
      <DestinationStatusBadge status={destination.status} />
      <span className="integrations__code">{t(`destinations.purposeKind.${destination.purpose}`)}</span>
      {destination.requestedByName && (
        <span className="integrations__code">
          {t('destinations.requestedBy', { name: destination.requestedByName })}
        </span>
      )}
      {destination.note && <span className="integrations__hint">{destination.note}</span>}
      {destination.allowPrivate && <Badge tone="warning">{t('destinations.privateBadge')}</Badge>}
      {!decided && (
        <PrivateNetworkApproval
          t={t}
          allowPrivate={allowPrivate}
          acknowledged={acknowledged}
          approveBlocked={approveBlocked}
          approvePending={approve.isPending}
          onAllowPrivate={(next) => patchDecision({ allowPrivate: next, acknowledged: false })}
          onAcknowledged={(next) => patchDecision({ acknowledged: next })}
          onApprove={() => approve.mutate()}
        />
      )}
      {destination.status !== DestinationStatus.Revoked && (
        <Button
          type="button"
          variant="danger"
          loading={revoke.isPending}
          onClick={() => revoke.mutate()}
        >
          {t(destination.status === DestinationStatus.Pending ? 'destinations.reject' : 'destinations.revoke')}
        </Button>
      )}
    </li>
  );
}
