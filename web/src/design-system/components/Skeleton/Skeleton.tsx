import { LoadingMark } from '../FlowMark/FlowMark';
import './Skeleton.css';

export function Skeleton({ width = '100%' }: { width?: string }) {
  return <span className="skeleton" style={{ width }} aria-hidden="true" />;
}

export function SkeletonRows({ rows = 5, label }: { rows?: number; label: string }) {
  return (
    <div className="skeleton-stack" role="status" aria-label={label}>
      <LoadingMark />
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} width={`${90 - (i % 3) * 12}%`} />
      ))}
    </div>
  );
}
