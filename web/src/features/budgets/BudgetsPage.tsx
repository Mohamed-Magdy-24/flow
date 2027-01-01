import { Button, QueryError, SkeletonRows } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { useAuth } from '../../shared/auth/AuthContext';
import { BudgetGroups } from './BudgetGroups';
import { useBudgetsPage, type BudgetGroup } from './useBudgetsPage';
import './BudgetsPage.css';

export function BudgetsPage() {
  const state = useBudgetsPage();
  const { t } = state;
  const { can } = useAuth();
  if (state.budgets.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (state.budgets.isError) {
    return <QueryError onRetry={() => { void state.budgets.refetch(); }} />;
  }
  const editable = can('budgets');
  const groups = new Map<string, BudgetGroup>();
  for (const line of state.budgets.data?.items ?? []) {
    const existing = groups.get(line.departmentId);
    const name = state.lang === 'ar' ? line.departmentNameAr : line.departmentNameEn;
    if (existing) {
      existing.lines.push(line);
      existing.allocated += line.allocated;
      existing.spent += line.spent;
      existing.consumed += line.consumed;
      existing.remaining += line.remaining;
    } else {
      groups.set(line.departmentId, {
        departmentId: line.departmentId, name, lines: [line],
        allocated: line.allocated, spent: line.spent, consumed: line.consumed,
        remaining: line.remaining, currency: line.currency,
      });
    }
  }
  const rows = [...groups.values()].filter((group) =>
    editable || group.allocated > 0 || group.spent > 0 || group.consumed > 0);
  return (
    <>
      <FactoryScope />
      <PageHeader title={t('budgets.title')} subtitle={t('budgets.subtitle')} />
      <div className="budgets__year">
        <Button size="sm" variant="secondary" onClick={() => state.setYear((year) => year - 1)}
          aria-label={t('budgets.previousYear')}>{state.year - 1}</Button>
        <strong className="budgets__year-value">{state.year}</strong>
        <Button size="sm" variant="secondary" onClick={() => state.setYear((year) => year + 1)}
          aria-label={t('budgets.nextYear')}>{state.year + 1}</Button>
      </div>
      <BudgetGroups rows={rows} editable={editable} lang={state.lang}
        draft={state.draft} setDraft={state.setDraft} save={state.save} saveError={state.saveError} />
    </>
  );
}
