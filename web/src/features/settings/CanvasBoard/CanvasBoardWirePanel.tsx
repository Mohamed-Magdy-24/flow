import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../design-system/components';

/**
 * His part 4: a wire, selected on its own, opens the side panel. From here a card is added between
 * the two cards the wire joins — the wire is cut and the new card sits on it — or the wire is deleted.
 */
/** A step added between two steps is nearly always a signature or a review, never a second start. */
export function defaultInsertKind(kinds: string[]): string {
  return kinds.find((kind) => kind === 'sign') ?? kinds.find((kind) => kind === 'review') ?? kinds[0] ?? 'approval';
}

export function CanvasBoardWirePanel({ kinds, kindLabel, onInsert, onRemove }: {
  kinds: string[];
  kindLabel: (kind: string) => string;
  onInsert: (kind: string) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const [kind, setKind] = useState(() => defaultInsertKind(kinds));
  return (
    <aside className="cboard__inspector">
      <div className="cboard__inspectorHead">
        <div>
          <p className="cboard__inspectorKind">{t('canvas.wireTitle')}</p>
          <p className="cboard__wireHint">{t('canvas.wireHint')}</p>
        </div>
      </div>
      <label className="cboard__field">
        <span>{t('canvas.wireKind')}</span>
        <select className="field__control" value={kind} onChange={(event) => setKind(event.target.value)}>
          {kinds.map((item) => <option key={item} value={item}>{kindLabel(item)}</option>)}
        </select>
      </label>
      <Button variant="primary" size="sm" onClick={() => onInsert(kind)}>{t('canvas.wireInsert')}</Button>
      <Button variant="ghost" size="sm" onClick={onRemove}>{t('canvas.deleteEdge')}</Button>
    </aside>
  );
}
