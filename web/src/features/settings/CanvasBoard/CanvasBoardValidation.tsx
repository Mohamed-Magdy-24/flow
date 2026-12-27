import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { validateCanvas } from '../canvasValidation';
import { type Board, type BoardNode } from './boardTypes';

export function CanvasBoardValidation({ board, labelOf }: { board: Board; labelOf?: (node: BoardNode) => string }) {
  const { t } = useTranslation();
  const issues = useMemo(() => validateCanvas(board.nodes, board.edges), [board]);
  if (board.nodes.length === 0) return null;
  const labelFor = (nodeId?: string, fallback?: string) => {
    const node = board.nodes.find((n) => n.id === nodeId);
    return node ? (labelOf ? labelOf(node) : node.label) : fallback ?? '';
  };
  return (
    <div className="cboard__sim" role="region" aria-label={t('canvas.validation.title')} aria-live="polite">
      <p className="cboard__simHint" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
        {issues.length === 0
          ? <><CheckCircle2 size={14} style={{ color: 'var(--color-success)' }} />{t('canvas.validation.ok')}</>
          : <><AlertTriangle size={14} style={{ color: 'var(--color-warning)' }} />{t('canvas.validation.title')}</>}
      </p>
      {issues.length > 0 && (
        <ul style={{ margin: 0, paddingInlineStart: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          {issues.map((issue, index) => (
            <li
              key={`${issue.code}-${issue.nodeId ?? ''}-${index}`}
              style={{ fontSize: 'var(--text-xs)', color: issue.severity === 'error' ? 'var(--color-danger)' : 'var(--color-text-muted)' }}
            >
              {t(`canvas.validation.${issue.code}`, { label: labelFor(issue.nodeId, issue.label) })}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
