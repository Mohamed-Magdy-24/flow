import type { TFunction } from 'i18next';
import { Button } from '../../../design-system/components';

interface PrivateNetworkApprovalProps {
  t: TFunction;
  allowPrivate: boolean;
  acknowledged: boolean;
  approveBlocked: boolean;
  approvePending: boolean;
  onAllowPrivate: (allowPrivate: boolean) => void;
  onAcknowledged: (acknowledged: boolean) => void;
  onApprove: () => void;
}

/**
 * Approving an address that may resolve inside the local network takes a separate
 * acknowledgement: the approver says, in so many words, that Flow may dial inside
 * the network for this exact scheme, host, port and base path.
 */
export function PrivateNetworkApproval(props: PrivateNetworkApprovalProps) {
  const { t, allowPrivate, acknowledged, approveBlocked, approvePending } = props;
  return (
    <>
      <label className="integrations__hint">
        <input
          type="checkbox"
          checked={allowPrivate}
          onChange={(event) => props.onAllowPrivate(event.target.checked)}
        />{' '}
        {t('destinations.allowPrivate')}
      </label>
      {allowPrivate && (
        <label className="integrations__hint">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(event) => props.onAcknowledged(event.target.checked)}
          />{' '}
          {t('destinations.allowPrivateAck')}
        </label>
      )}
      <Button
        type="button"
        variant="secondary"
        disabled={approveBlocked}
        loading={approvePending}
        onClick={props.onApprove}
      >
        {t('destinations.approve')}
      </Button>
    </>
  );
}
