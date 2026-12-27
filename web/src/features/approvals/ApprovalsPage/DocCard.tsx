

import { memo } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Avatar } from '../../../design-system/components';

import { appLocale, formatAmount } from '../../../shared/format';

import type { DocumentListItem } from '../../../shared/api/types';

import { StepDots } from './StepDots';
import { StepAge } from './StepAge';
export const DocCard = memo(function DocCard({ doc, stageTotal, typeName }: { doc: DocumentListItem; stageTotal: number; typeName: (code: string) => string }) {
  const { t, i18n } = useTranslation();
  return (
    <article className="kanban-card">
      <div className="kanban-card__head">
        <Avatar name={doc.creatorName} userId={doc.creatorUserId} hasPhoto={doc.creatorHasAvatar} />
        <div className="kanban-card__meta">
          <div className="kanban-card__title" title={doc.summary}>{doc.summary}</div>
          <div className="kanban-card__sub">
            {typeName(doc.typeCode)}
            {doc.number ? (
              <>
                {' · '}
                <Link to={`/documents/${doc.id}`} className="doc-number-link">{doc.number}</Link>
              </>
            ) : ''}
          </div>
        </div>
      </div>
      <StepDots step={doc.currentStep} total={doc.stepTotal ?? stageTotal} />
      <div className="kanban-card__count">
        {t('approvals.stepOf', { n: doc.currentStep ?? 0, total: doc.stepTotal ?? stageTotal })}
        {doc.amount ? ` · ${formatAmount(doc.amount, doc.currency ?? null, appLocale(i18n.language))}` : ''}
      </div>
      <StepAge item={doc} />
      <Link to={`/documents/${doc.id}`} className="kanban-card__action">
        <Check size={14} />
        {t('approvals.open')}
      </Link>
    </article>
  );
});
