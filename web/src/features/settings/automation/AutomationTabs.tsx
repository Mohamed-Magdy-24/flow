import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Tabs } from '../../../design-system/components';

/** The three faces of the automation section: what is wired, the workflows themselves, and their runs. */
export function AutomationTabs({ active }: { active: 'board' | 'workflows' | 'runs' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <Tabs
      items={[
        { id: 'board', label: t('automation.tabs.board') },
        { id: 'workflows', label: t('automation.tabs.workflows') },
        { id: 'runs', label: t('automation.tabs.runs') },
      ]}
      active={active}
      onChange={(id) => navigate(id === 'board' ? '/settings/automation' : `/settings/automation/${id}`)}
    />
  );
}
