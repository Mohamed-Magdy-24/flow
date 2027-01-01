import { Download } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { Button, Card, EmptyState, SkeletonRows } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { DecisionTimeCard } from './DecisionTimeCard';
import { useDecisionTimePage } from './useDecisionTimePage';
import './DecisionTimePage.css';

/**
 * The page the average-decision counter opens: one card per person who decided papers, each with the
 * hours he held them, and the papers themselves with when they reached him, when he decided, and who is
 * holding them now. The second Excel he asked for comes from this page.
 */
export function DecisionTimePage() {
  const state = useDecisionTimePage();
  const { t } = state;
  if (!state.allowed) return <Navigate to="/" replace />;
  if (state.query.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (state.query.isError) return <EmptyState tone="error" title={t('common.error')} />;
  const slowest = state.people[0]?.avgHours ?? 0;
  return (
    <>
      <FactoryScope />
      <PageHeader title={t('dashboard.decisionTime.title')} subtitle={t('dashboard.decisionTime.subtitle')}
        actions={<Button variant="secondary" onClick={state.exportDecisionTime}><Download size={15} />{t('dashboard.decisionTime.export')}</Button>} />
      {state.people.length === 0 ? <EmptyState title={t('dashboard.decisionTime.empty')} /> : (
        <>
          <div className="decision-cards">
            {state.people.map((person) => (
              <DecisionTimeCard key={person.userId} person={person} share={state.share(person.avgHours)} slowestLabel={person.avgHours === slowest} />
            ))}
          </div>
          {state.truncated && <p className="decision-note">{t('dashboard.decisionTime.truncated')}</p>}
        </>
      )}
      {state.byType.length > 0 && (
        <Card>
          <h3 className="card__title">{t('dashboard.decisionTime.perType')}</h3>
          <ul className="decision-types">
            <li className="decision-types__head">
              <span>{t('dashboard.decisionTime.typeHeader')}</span>
              <span>{t('dashboard.decisionTime.avgHeader')}</span>
              <span>{t('dashboard.decisionTime.countHeader')}</span>
            </li>
            {state.byType.map((row) => (
              <li key={row.typeCode}>
                <span>{state.typeName(row)}</span>
                <span>{state.hours(row.avgHours)}</span>
                <span>{state.figure(row.count)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
