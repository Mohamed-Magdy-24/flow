

import { Check } from 'lucide-react';

import '../ApprovalsPage.css';

export function StepDots({ step, total }: { step: number | null; total: number }) {
  const current = step ?? 0;
  return (
    <div className="kanban-card__dots" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`dot${i < current - 1 ? ' dot--done' : i === current - 1 ? ' dot--now' : ''}`}>
          {i < current - 1 ? <Check size={9} /> : null}
        </span>
      ))}
    </div>
  );
}
