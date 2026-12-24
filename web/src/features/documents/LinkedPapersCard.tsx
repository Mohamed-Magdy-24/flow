import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, Card, SkeletonRows } from '../../design-system/components';
import { api } from '../../shared/api/client';
import type { DocumentTree } from '../../shared/api/types';
import { StatusBadge } from './StatusBadge';
import './LinkedPapersCard.css';

/**
 * The paper's place in the tree: what it came from and what it produced. Every link is a real paper
 * with its own state, and a required parent that is not approved is called out because it is what
 * holds this paper back.
 */
export function LinkedPapersCard({ documentId }: { documentId: string }) {
  const { t } = useTranslation();
  const links = useQuery({ queryKey: ['document-links', documentId], queryFn: () => api<DocumentTree>(`/documents/${documentId}/links`) });

  if (links.isLoading) return <SkeletonRows label={t('common.loading')} rows={2} />;
  if (links.isError) return null;
  const { parents, children } = links.data!;
  if (parents.length === 0 && children.length === 0) return null;

  return (
    <Card title={t('links.title')}>
      {parents.length > 0 && (
        <section className="links__group">
          <h4 className="links__heading">{t('links.from')}</h4>
          <ul className="links__list">
            {parents.map((p) => (
              <li key={p.parentId}>
                <Link to={`/documents/${p.parentId}`} className="links__number">
                  {p.parentNumber ?? t('links.noNumber')}
                </Link>
                {p.parentNavCode && <Badge tone="neutral">{t('links.navCode', { code: p.parentNavCode })}</Badge>}
                <span className="links__summary">{p.parentSummary}</span>
                <StatusBadge status={p.parentStatus} />
                <Badge tone={p.required ? 'neutral' : 'success'}>{p.required ? t('links.required') : t('links.informational')}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
      {children.length > 0 && (
        <section className="links__group">
          <h4 className="links__heading">{t('links.produced')}</h4>
          <ul className="links__list">
            {children.map((c) => (
              <li key={c.childId}>
                <Link to={`/documents/${c.childId}`} className="links__number">
                  {c.childNumber ?? t('links.noNumber')}
                </Link>
                {c.childNavCode && <Badge tone="neutral">{t('links.navCode', { code: c.childNavCode })}</Badge>}
                <span className="links__summary">{c.childSummary}</span>
                <StatusBadge status={c.childStatus} />
                <Badge tone={c.required ? 'neutral' : 'success'}>{c.required ? t('links.required') : t('links.informational')}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Card>
  );
}
