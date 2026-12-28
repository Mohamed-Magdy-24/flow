import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Card, EmptyState, QueryError, SkeletonRows } from '../../design-system/components';
import type { NotificationItem, Paged } from '../../shared/api/types';
import { NotificationList } from './NotificationsContent';
import { notificationDestination } from './notificationDto';

export type NotificationsInbox = Paged<NotificationItem> & { unread: number };

/** The notifications list card: loading, error, empty, or the page of items. */
export function NotificationsInboxCard(props: {
  loading: boolean;
  failed: boolean;
  inbox: NotificationsInbox | undefined;
  actingId: string | null;
  onRetry: () => void;
  onRead: (id: string) => void;
  onPage: (page: number) => void;
  onAct: (item: NotificationItem, action: 'approve' | 'return') => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const inbox = props.inbox;
  return (
    <Card flush>
      {props.loading ? (
        <SkeletonRows label={t('common.loading')} />
      ) : props.failed || !inbox ? (
        <QueryError onRetry={props.onRetry} />
      ) : inbox.items.length === 0 ? (
        <EmptyState title={t('notifications.empty')} />
      ) : (
        <NotificationList
          items={inbox.items}
          page={inbox.page}
          pageSize={inbox.pageSize}
          total={inbox.total}
          t={t}
          onOpen={(item) => {
            if (!item.readAt) props.onRead(item.id);
            const destination = notificationDestination(item);
            if (destination) navigate(destination);
          }}
          onPage={props.onPage}
          onAct={props.onAct}
          actingId={props.actingId}
        />
      )}
    </Card>
  );
}
