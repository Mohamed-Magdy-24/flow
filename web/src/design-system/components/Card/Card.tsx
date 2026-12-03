import type { HTMLAttributes, ReactNode } from 'react';
import './Card.css';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  flush?: boolean;
  title?: string;
}

export function Card({ flush, title, children, className, ...rest }: CardProps) {
  return (
    <div className={['card', flush && 'card--flush', className].filter(Boolean).join(' ')} {...rest}>
      {title && <h3 className="card__title">{title}</h3>}
      {children}
    </div>
  );
}

export function Stat({ label, value, caption }: { label: string; value: ReactNode; caption?: string }) {
  return (
    <Card title={label}>
      <div className="stat__value">{value}</div>
      {caption && <div className="stat__caption">{caption}</div>}
    </Card>
  );
}
