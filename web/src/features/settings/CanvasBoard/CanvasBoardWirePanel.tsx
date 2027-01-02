import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../design-system/components';

/**
 * His part 4: a wire, selected on its own, opens the side panel. From here a card is added between
 * the two cards the wire joins — the wire is cut and the new card sits on it — or the wire is deleted.
 */
export function CanvasBoardWirePanel({ kinds, kindLabel, defaultKind, onInsert, onRemove }: {
  kinds: string[];
  kindLabel: (kind: string) => string;
  defaultKind: string;
  onInsert: (kind: string) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const [kind, setKind] = useState(defaultKind);
  return (
    <aside className="cboard__inspector">
      <div className="cboard__inspectorHead">
        <div>
          <p className="cboard__inspectorKind">{t('canvas.wireTitle')}</p>
          <p className="cboard__inspectorTitle">{t('canvas.wireHint')}</p>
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
