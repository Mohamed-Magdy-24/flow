import { useTranslation } from 'react-i18next';
import { Maximize2, Minimize2, Plus, Redo2, Route, Undo2 } from 'lucide-react';
import { Button } from '../../../design-system/components';

interface CanvasBoardToolbarProps {
  readOnly?: boolean;
  kinds: string[];
  kindLabel: (kind: string) => string;
  addNode: (kind: string) => void;
  simOpen: boolean;
  setSimOpen: (value: boolean | ((open: boolean) => boolean)) => void;
  zoom: number;
  setZoom: (value: number | ((zoom: number) => number)) => void;
  fit: (whole?: boolean) => void;
  tidy: () => void;
  fullscreen: boolean;
  toggleFullscreen: () => void;
  pending: { from: string; side: string | null } | null;
  sideLabel: (side: string) => string;
  disarm: () => void;
  minZoom: number;
  maxZoom: number;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function CanvasBoardToolbar({
  readOnly, kinds, kindLabel, addNode, simOpen, setSimOpen, zoom, setZoom,
  fit, tidy, fullscreen, toggleFullscreen, pending, sideLabel, disarm, minZoom, maxZoom,
  undo, redo, canUndo, canRedo,
}: CanvasBoardToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className="cboard__tools">
      {!readOnly && (
        <>
          <span className="cboard__toolsLabel">{t('canvas.add')}</span>
          {kinds.map((kind) => (
            <Button key={kind} variant="secondary" size="sm" onClick={() => addNode(kind)}>
              <Plus size={14} />{kindLabel(kind)}
            </Button>
          ))}
        </>
      )}
      {!readOnly && (
        <>
          <Button variant="secondary" size="sm" disabled={!canUndo} onClick={undo} aria-label={t('canvas.undo')} title={t('canvas.undo')}>
            <Undo2 size={14} />{t('canvas.undo')}
          </Button>
          <Button variant="secondary" size="sm" disabled={!canRedo} onClick={redo} aria-label={t('canvas.redo')} title={t('canvas.redo')}>
            <Redo2 size={14} />{t('canvas.redo')}
          </Button>
        </>
      )}
      <Button variant={simOpen ? 'primary' : 'secondary'} size="sm" aria-pressed={simOpen} onClick={() => setSimOpen((open) => !open)}>
        <Route size={14} />{t('canvas.testRun')}
      </Button>
      <span className="cboard__zoom">
        <button type="button" aria-label={t('canvas.zoomOut')} title={t('canvas.zoomOut')} onClick={() => setZoom((z) => Math.max(minZoom, Number((z - 0.1).toFixed(2))))}>−</button>
        <span className="cboard__zoomValue" title={t('canvas.zoomHint')}>{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label={t('canvas.zoomIn')} title={t('canvas.zoomIn')} onClick={() => setZoom((z) => Math.min(maxZoom, Number((z + 0.1).toFixed(2))))}>+</button>
        <button type="button" className="cboard__fit" onClick={() => fit(true)}>{t('canvas.fit')}</button>
        {!readOnly && (
          <button type="button" className="cboard__fit" onClick={() => { tidy(); setZoom(1); }}>{t('canvas.tidy')}</button>
        )}
        <button type="button" className="cboard__fit cboard__fullscreen" aria-label={fullscreen ? t('canvas.exitFullscreen') : t('canvas.fullscreen')} title={fullscreen ? t('canvas.exitFullscreen') : t('canvas.fullscreen')} aria-pressed={fullscreen} onClick={toggleFullscreen}>
          {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </span>
      {pending && (
        <span className="cboard__pending">
          {pending.side ? t('canvas.connectHintSide', { side: sideLabel(pending.side) }) : t('canvas.connectHint')}
          <button type="button" className="cboard__cancel" onClick={disarm}>{t('canvas.cancelConnect')}</button>
        </span>
      )}
    </div>
  );
}
