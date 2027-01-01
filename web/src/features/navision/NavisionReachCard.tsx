import type { TFunction } from 'i18next';
import { Card, SkeletonRows } from '../../design-system/components';

export interface ReachableModules {
  ok: boolean;
  serviceUrl: string;
  modules: string[];
  message: string | null;
}

/**
 * What his Navision account can reach, as the server itself answered. With no answer it says it cannot
 * read them yet and why, and carries no list: an empty list would read as "your account holds no
 * modules", which is a different and untrue thing.
 */
export function NavisionReachCard({ reach, loading, t }: { reach: ReachableModules | undefined; loading: boolean; t: TFunction }) {
  return (
    <Card title={t('navision.reachableTitle')}>
      {loading ? <SkeletonRows label={t('common.loading')} /> : !reach ? null : reach.ok ? (
        <ul className="automation__issues">{reach.modules.map((name) => <li key={name} dir="ltr">{name}</li>)}</ul>
      ) : (
        <p className="archive-hint">{reach.message}</p>
      )}
    </Card>
  );
}
