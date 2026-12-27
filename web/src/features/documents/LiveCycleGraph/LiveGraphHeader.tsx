import { Maximize2, Minimize2, Minus, Plus, Scan } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CycleGraphNode } from '../../../shared/api/types';
import type { GraphLabels } from './GraphLabels';
export function LiveGraphHeader({
  current, labels, zoom, fullscreen, onZoom, onFit, onToggleFullscreen,
  fallback,
}: {
  current: CycleGraphNode | undefined;
  labels: GraphLabels;
  fallback: string;
  zoom: number;
  fullscreen: boolean;
  onZoom: (factor: number) => void;
  onFit: () => void;
  onToggleFullscreen: () => void;
}) {
  const { t } = useTranslation();
  return <header className="lgraph__head">
    <span className="eyebrow">{t('flow.cycleTitle')}</span>
    <span className="lgraph__now" role="status">{current ? `${t('flow.graphCurrent')}: ${labels.labelOf(current)}` : fallback}</span>
    <span className="lgraph__tools">
      <button type="button" aria-label={t('canvas.zoomOut')} title={t('canvas.zoomOut')} onClick={() => onZoom(1 / 1.2)}><Minus size={14} aria-hidden="true" /></button>
      <span className="lgraph__zoom" title={t('canvas.zoomHint')}>{Math.round(zoom * 100)}%</span>
      <button type="button" aria-label={t('canvas.zoomIn')} title={t('canvas.zoomIn')} onClick={() => onZoom(1.2)}><Plus size={14} aria-hidden="true" /></button>
      <button type="button" aria-label={t('canvas.fit')} title={t('canvas.fit')} onClick={onFit}><Scan size={14} aria-hidden="true" /></button>
      <button type="button" aria-label={fullscreen ? t('canvas.exitFullscreen') : t('canvas.fullscreen')}
        title={fullscreen ? t('canvas.exitFullscreen') : t('canvas.fullscreen')} aria-pressed={fullscreen} onClick={onToggleFullscreen}>
        {fullscreen ? <Minimize2 size={14} aria-hidden="true" /> : <Maximize2 size={14} aria-hidden="true" />}
      </button>
    </span>
  </header>;
}

export function LiveGraphLegend() {
  const { t } = useTranslation();
  return <footer className="lgraph__legend">
    <span><i className="lgraph__swatch lgraph__swatch--completed" aria-hidden="true" />{t('flow.graphCompleted')}</span>
    <span><i className="lgraph__swatch lgraph__swatch--current" aria-hidden="true" />{t('flow.graphCurrent')}</span>
    <span><i className="lgraph__swatch lgraph__swatch--upcoming" aria-hidden="true" />{t('flow.graphUpcoming')}</span>
    <span><i className="lgraph__swatch lgraph__swatch--not_taken" aria-hidden="true" />{t('flow.graphNotTaken')}</span>
    <span className="lgraph__hint">{t('flow.graphHint')}</span>
  </footer>;
}
