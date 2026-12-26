import { UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { useInboxPage } from '../useInboxPage';
import { InboxDetail, InboxPicker, InboxThreadList } from '../InboxViews';
import '../InboxPage.css';

export function InboxPage() {
  const { t } = useTranslation();
  const state = useInboxPage();
  return (
    <>
      <PageHeader title={t('inbox.title')} subtitle={t('inbox.subtitle')} actions={
        <Button variant="primary" onClick={() => state.setPickerOpen(true)}>
          <UserPlus size={15} />{t('inbox.new')}
        </Button>
      } />
      <InboxPicker state={state} />
      <div className="inbox">
        <InboxThreadList state={state} />
        <InboxDetail state={state} />
      </div>
    </>
  );
}
