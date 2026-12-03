import type { ReactNode } from 'react';
import './Tabs.css';

export interface TabItem {
  id: string;
  label: string;
  badge?: ReactNode;
}

export function Tabs({ items, active, onChange }: { items: TabItem[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((t) => (
        <button key={t.id} type="button" role="tab" className="tabs__tab" aria-selected={t.id === active} onClick={() => onChange(t.id)}>
          {t.label}
          {t.badge}
        </button>
      ))}
    </div>
  );
}
