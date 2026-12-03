import type { KeyboardEvent, ReactNode } from 'react';
import './Table.css';

export interface Column<T> {
  key: string;
  header: ReactNode;
  render: (row: T) => ReactNode;
}

interface TableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
}

export function Table<T>({ columns, rows, rowKey, onRowClick }: TableProps<T>) {
  const onKey = (e: KeyboardEvent, row: T) => {
    if (onRowClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onRowClick(row);
    }
  };
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              data-clickable={onRowClick ? 'true' : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={(e) => onKey(e, row)}
            >
              {columns.map((c) => (
                <td key={c.key}>{c.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface PagerProps {
  page: number;
  pageSize: number;
  total: number;
  summary: string;
  previousLabel: string;
  nextLabel: string;
  onPage: (page: number) => void;
}

export function Pager({ page, pageSize, total, summary, previousLabel, nextLabel, onPage }: PagerProps) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="pager">
      <span>{summary}</span>
      <div className="pager__buttons">
        <button type="button" className="btn btn--secondary btn--sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {previousLabel}
        </button>
        <button type="button" className="btn btn--secondary btn--sm" disabled={page >= last} onClick={() => onPage(page + 1)}>
          {nextLabel}
        </button>
      </div>
    </div>
  );
}
