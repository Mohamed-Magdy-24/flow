import { useTranslation } from 'react-i18next';
import { Button } from '../../design-system/components';

/** Announce and mark-all-read actions in the notifications header. */
export function NotificationsHeaderActions(props: {
  canAnnounce: boolean;
  showMarkAll: boolean;
  allRead: boolean;
  markAllPending: boolean;
  onAnnounce: () => void;
  onMarkAll: () => void;
}) {
  const { t } = useTranslation();
  return (
    <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
      {props.canAnnounce && <Button onClick={props.onAnnounce}>{t('granular.announce')}</Button>}
      {props.showMarkAll ? (
        <Button
          variant="secondary"
          loading={props.markAllPending}
          confirmed={props.allRead}
          confirmedLabel={t('notifications.allRead')}
          onClick={props.onMarkAll}
        >
          {props.allRead ? t('notifications.allRead') : t('notifications.markAll')}
        </Button>
      ) : null}
    </span>
  );
}
