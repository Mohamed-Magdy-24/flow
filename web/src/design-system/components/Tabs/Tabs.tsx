import { useEffect, useRef, type ReactNode } from 'react';
import { useViewModelState } from '../../../shared/hooks/useViewModelState';
import './Tabs.css';

export interface TabItem {
  id: string;
  label: string;
  badge?: ReactNode;
}

/**
 * A tab strip. At a narrow width the tabs cannot all fit, so the strip scrolls sideways. The strip
 * reports which side still has tabs behind it and fades that edge, and it keeps a thin bar visible
 * while it can scroll: a hard cut at the edge reads as a mistake, not as "there is more".
 */
export function Tabs({ items, active, onChange }: { items: TabItem[]; active: string; onChange: (id: string) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  const { state: edges, patch: patchEdges } = useViewModelState({ start: false, end: false });

  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const measure = () => {
      const start = el.scrollLeft > 2;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      patchEdges({ start, end });
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [items.length, patchEdges]);

  return (
    <div
      ref={strip}
      className="tabs"
      role="tablist"
      data-more-start={edges.start ? 'true' : undefined}
      data-more-end={edges.end ? 'true' : undefined}
    >
      {items.map((t) => (
        <button key={t.id} type="button" role="tab" className="tabs__tab" aria-selected={t.id === active} onClick={() => onChange(t.id)}>
          {t.label}
          {t.badge}
        </button>
      ))}
    </div>
  );
}
