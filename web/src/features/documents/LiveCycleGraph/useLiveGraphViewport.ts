import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { CycleGraph } from '../../../shared/api/types';
import { MAX_ZOOM } from './GraphMaxZoom';
import { MIN_ZOOM } from './GraphMinZoom';
import type { View } from './GraphViewTransform';
type ViewportRef = RefObject<HTMLDivElement>;
type RootRef = RefObject<HTMLElement>;
type ViewSetter = (value: View | ((current: View) => View)) => void;

export function useLiveGraphViewport(
  graph: CycleGraph,
  width: number,
  height: number,
  root: RootRef,
  viewport: ViewportRef,
) {
  const [state, setState] = useState<{ view: View; fullscreen: boolean }>({
    view: { tx: 0, ty: 0, zoom: 1 }, fullscreen: false,
  });
  const { view, fullscreen } = state;
  const setView = useCallback<ViewSetter>((value) => setState((prev) => ({
    ...prev, view: typeof value === 'function' ? (value as (current: View) => View)(prev.view) : value,
  })), []);
  const setFullscreen = useCallback((fullscreen: boolean) => setState((prev) => ({ ...prev, fullscreen })), []);
  const drag = useRef<{ startX: number; startY: number; tx: number; ty: number } | null>(null);
  const graphSignature = graph.nodes.map((node) => node.id).join('|');

  const fit = () => fitGraph(viewport.current, width, height, setView);
  useGraphFit(graphSignature, width, height, viewport, setView);
  useFullscreenState(root, setFullscreen);
  useWheelZoom(viewport, setView);

  const zoomBy = (factor: number) => setView((current) => {
    const box = viewport.current;
    const cx = box ? box.clientWidth / 2 : 0;
    const cy = box ? box.clientHeight / 2 : 0;
    const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current.zoom * factor));
    const scale = zoom / current.zoom;
    return { zoom, tx: cx - (cx - current.tx) * scale, ty: cy - (cy - current.ty) * scale };
  });
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    drag.current = { startX: event.clientX, startY: event.clientY, tx: view.tx, ty: view.ty };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const held = drag.current;
    if (held) setView((current) => ({ ...current, tx: held.tx + event.clientX - held.startX, ty: held.ty + event.clientY - held.startY }));
  };
  const endDrag = () => { drag.current = null; };
  return { view, fullscreen, fit, zoomBy, toggleFullscreen, onPointerDown, onPointerMove, endDrag };
}

function fitGraph(box: HTMLDivElement | null, width: number, height: number, setView: ViewSetter): void {
  if (!box) return;
  const zoom = Math.max(MIN_ZOOM, Math.min(1, box.clientWidth / width, box.clientHeight / height));
  setView({ zoom, tx: (box.clientWidth - width * zoom) / 2, ty: (box.clientHeight - height * zoom) / 2 });
}

function useGraphFit(signature: string, width: number, height: number, viewport: ViewportRef, setView: ViewSetter): void {
  const fittedFor = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (fittedFor.current === signature) return;
    fittedFor.current = signature;
    fitGraph(viewport.current, width, height, setView);
  }, [signature, width, height, viewport, setView]);
}

function useFullscreenState(root: RootRef, setFullscreen: (value: boolean) => void): void {
  useEffect(() => {
    const onFullscreen = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, [root, setFullscreen]);
}

function useWheelZoom(viewport: ViewportRef, setView: ViewSetter): void {
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      setView((current) => {
        const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current.zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1)));
        const scale = zoom / current.zoom;
        return { zoom, tx: px - (px - current.tx) * scale, ty: py - (py - current.ty) * scale };
      });
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [viewport, setView]);
}
