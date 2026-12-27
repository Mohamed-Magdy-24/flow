import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { Button, IconButton } from '../../../design-system/components';
import type { BoardNode } from './boardTypes';
import { kindIcon } from './boardNodeHelpers';
import { NodeComments } from './NodeComments';

interface CanvasBoardInspectorProps {
  selected: BoardNode;
  readOnly?: boolean;
  kindLabel: (kind: string) => string;
  labelOf?: (node: BoardNode) => string;
  inspector?: (node: BoardNode, update: (patch: Partial<BoardNode>) => void) => ReactNode;
  update: (id: string, patch: Partial<BoardNode>) => void;
  removeNode: (id: string) => void;
  selectedEdge: number | null;
  removeEdge: (index: number) => void;
}

export function CanvasBoardInspector({
  selected, readOnly, kindLabel, labelOf, inspector, update, removeNode, selectedEdge, removeEdge,
}: CanvasBoardInspectorProps) {
  const { t } = useTranslation();
  return (
    <aside className="cboard__inspector">
      <div className="cboard__inspectorHead">
        <span className="cboard__icon">{kindIcon(selected.kind)}</span>
        <div>
          <p className="cboard__inspectorKind">{kindLabel(selected.kind)}</p>
          <p className="cboard__inspectorTitle">{labelOf ? labelOf(selected) : selected.label}</p>
        </div>
        {!readOnly && (
          <IconButton label={t('canvas.delete')} onClick={() => removeNode(selected.id)}>
            <Trash2 size={14} />
          </IconButton>
        )}
      </div>
      {inspector?.(selected, (patch) => update(selected.id, patch))}
      <NodeComments node={selected} readOnly={readOnly} update={(patch) => update(selected.id, patch)} />
      {selectedEdge !== null && !readOnly && (
        <Button variant="ghost" size="sm" onClick={() => removeEdge(selectedEdge)}>
          {t('canvas.deleteEdge')}
        </Button>
      )}
    </aside>
  );
}
