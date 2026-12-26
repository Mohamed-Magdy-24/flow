import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Board } from './part_2';
import { FIT_FLOOR } from './part_7';
import { READABLE_ZOOM } from './part_8';
import { MIN_ZOOM } from './part_6';
import { MAX_ZOOM } from './part_13';

export function useCanvasBoardChrome(
  board: Board,
  selectedId: string | null,
  width: number,
  height: number,
) {
  const root = useRef<HTMLDivElement | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const fit = useCallback(
    (whole = true, floor = whole ? FIT_FLOOR : READABLE_ZOOM) => {
      const pane = viewport.current;
      if (!pane) return;
      const byWidth = (pane.clientWidth - 8) / width;
      const byHeight = (pane.clientHeight - 8) / height;
      const ratio = whole ? Math.min(byWidth, byHeight) : byWidth;
      setZoom(Number(Math.min(1, Math.max(floor, ratio)).toFixed(2)));
    },
    [width, height],
  );
  useLayoutEffect(() => {
    fit(true);
  }, [board.nodes.length === 0]);
  useLayoutEffect(() => {
    fit(true, MIN_ZOOM);
  }, [selectedId !== null]);
  useEffect(() => {
    const onFullscreen = () => {
      setFullscreen(document.fullscreenElement === root.current);
      window.requestAnimationFrame(() => fit(true, MIN_ZOOM));
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, [fit]);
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
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  return { root, viewport, zoom, setZoom, fullscreen, fit, toggleFullscreen };
}
