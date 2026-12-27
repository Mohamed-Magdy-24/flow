

import { useTranslation } from 'react-i18next';

import type { DocumentListItem } from '../../../shared/api/types';

import { fmtAge } from './fmtAge';
export function StepAge({ item }: { item: DocumentListItem }) {
  const { t } = useTranslation();
  if (item.deadlineDueAt) {
    const leftH = (new Date(item.deadlineDueAt).getTime() - Date.now()) / 3_600_000;
    return (
      <div className={`kanban-card__age${leftH < 0 ? ' kanban-card__age--over' : ''}`}>
        {leftH < 0 ? t('approvals.pastDue', { age: fmtAge(-leftH) }) : t('approvals.dueIn', { age: fmtAge(leftH) })}
      </div>
    );
  }
  if (!item.stepAssignedAt || item.stepSlaHours === null) return null;
  const ageH = (Date.now() - new Date(item.stepAssignedAt).getTime()) / 3_600_000;
  const overdue = ageH > item.stepSlaHours;
  return (
    <div className={`kanban-card__age${overdue ? ' kanban-card__age--over' : ''}`}>
      {overdue ? t('approvals.overdue', { age: fmtAge(ageH) }) : t('approvals.waiting', { age: fmtAge(ageH) })}
    </div>
  );
}
