import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { Badge, Button, Dialog, Input, Pager, Select, Textarea } from '../../design-system/components';
import type { NotificationItem } from '../../shared/api/types';
import { DateText } from '../../shared/DateText';

interface Announcement {
  siteId: string;
  title: string;
  body: string;
}

interface SiteOption {
  id: string;
  nameAr: string;
  nameEn: string;
}

export function AnnouncementDialog({
  value,
  sites,
  canChooseAll,
  pending,
  t,
  language,
  onChange,
  onClose,
  onSend,
}: {
  value: Announcement;
  sites: SiteOption[];
  canChooseAll: boolean;
  pending: boolean;
  t: TFunction;
  language: string;
  onChange: (value: Announcement) => void;
  onClose: () => void;
  onSend: () => void;
}) {
  return (
    <Dialog title={t('granular.announceTitle')} onClose={onClose} actions={<><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button disabled={value.title.trim().length < 2 || value.body.trim().length < 2} loading={pending} onClick={onSend}>{t('granular.send')}</Button></>}>
      <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
        <Select label={t('granular.audience')} value={value.siteId} onChange={(event) => onChange({ ...value, siteId: event.target.value })}>
          {canChooseAll && <option value="">{t('granular.allCompany')}</option>}
          {sites.map((site) => <option key={site.id} value={site.id}>{language === 'ar' ? site.nameAr : site.nameEn}</option>)}
        </Select>
        <Input label={t('granular.announceSubject')} value={value.title} onChange={(event) => onChange({ ...value, title: event.target.value })} maxLength={120} />
        <Textarea label={t('granular.note')} value={value.body} onChange={(event) => onChange({ ...value, body: event.target.value })} maxLength={2000} />
      </div>
    </Dialog>
  );
}

export function NotificationList({
  items,
  page,
  pageSize,
  total,
  t,
  onOpen,
  onPage,
  renderBody,
}: {
  items: NotificationItem[];
  page: number;
  pageSize: number;
  total: number;
  t: TFunction;
  onOpen: (item: NotificationItem) => void;
  onPage: (page: number) => void;
  renderBody: (item: NotificationItem) => ReactNode;
}) {
  return (
    <>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {items.map((item) => (
          <li key={item.id} style={{ borderBlockEnd: '1px solid var(--color-border)' }}>
            <button type="button" className="btn btn--ghost" style={{ width: '100%', height: 'auto', padding: 'var(--space-4)', justifyContent: 'space-between', textAlign: 'start' }} onClick={() => onOpen(item)}>
              <span>
                {renderBody(item)}
                <span style={{ display: 'block', fontSize: 'var(--text-xs)', color: 'var(--color-text-subtle)' }}><DateText value={item.createdAt} withTime /></span>
              </span>
              {!item.readAt && <Badge tone="info">{t('home.open')}</Badge>}
            </button>
          </li>
        ))}
      </ul>
      {total > pageSize && <Pager
        page={page}
        pageSize={pageSize}
        total={total}
        summary={t('common.pageSummary', { from: (page - 1) * pageSize + 1, to: Math.min(total, page * pageSize), total })}
        previousLabel={t('common.previous')}
        nextLabel={t('common.next')}
        onPage={onPage}
      />}
    </>
  );
}
