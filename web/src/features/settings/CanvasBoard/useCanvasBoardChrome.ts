import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import { type Board } from './boardTypes';
import { FIT_FLOOR, READABLE_ZOOM, MIN_ZOOM, MAX_ZOOM } from './boardGeometry';

interface CanvasChromeView { zoom: number; fullscreen: boolean }
const INITIAL_CANVAS_CHROME: CanvasChromeView = { zoom: 1, fullscreen: false };

export function useCanvasBoardChrome(
  board: Board,
  selectedId: string | null,
  width: number,
  height: number,
) {
  const root = useRef<HTMLDivElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const { state, setter } = useViewModelState(INITIAL_CANVAS_CHROME);
  const { zoom, fullscreen } = state;
  const setZoom = setter('zoom'); const setFullscreen = setter('fullscreen');
  const fit = useCallback(
    (whole = true, floor = whole ? FIT_FLOOR : READABLE_ZOOM) => {
      const pane = viewport.current;
      if (!pane) return;
      const byWidth = (pane.clientWidth - 8) / width;
      const byHeight = (pane.clientHeight - 8) / height;
      const ratio = whole ? Math.min(byWidth, byHeight) : byWidth;
      setZoom(Number(Math.min(1, Math.max(floor, ratio)).toFixed(2)));
    },
    [width, height, setZoom],
  );
  // Refit only when the board empties/fills or selection appears/disappears;
  // a changing fit (board extent while dragging) must not reset the zoom.
  const fitRef = useRef(fit);
  fitRef.current = fit;
  const isEmpty = board.nodes.length === 0;
  const hasSelection = selectedId !== null;
  useLayoutEffect(() => {
    fitRef.current(true);
  }, [isEmpty]);
  useLayoutEffect(() => {
    fitRef.current(true, MIN_ZOOM);
  }, [hasSelection]);
  useEffect(() => {
    const onFullscreen = () => {
      setFullscreen(document.fullscreenElement === root.current);
      window.requestAnimationFrame(() => fit(true, MIN_ZOOM));
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, [fit, setFullscreen]);
  useEffect(() => {
    const pane = viewport.current;
    if (!pane) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setZoom((current) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((current + (event.deltaY < 0 ? 0.1 : -0.1)).toFixed(2)))));
    };
    pane.addEventListener('wheel', onWheel, { passive: false });
    return () => pane.removeEventListener('wheel', onWheel);
  }, [setZoom]);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  return { root, viewport, zoom, setZoom, fullscreen, fit, toggleFullscreen };
}
