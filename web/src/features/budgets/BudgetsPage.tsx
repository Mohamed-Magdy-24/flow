import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, Input, QueryError, SkeletonRows, useToast } from '../../design-system/components';
import { FactoryScope } from '../../layout/FactoryScope';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import type { BudgetLine } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { appLocale, formatAmount } from '../../shared/format';
import './BudgetsPage.css';

interface Group {
  departmentId: string;
  name: string;
  lines: BudgetLine[];
  allocated: number;
  spent: number;
  consumed: number;
  remaining: number;
  currency: string;
}

// The same formatter the rest of the product uses, so a budget line and an approval card cannot write
// the same amount two ways.
const money = (value: number, currency: string, lang: string): string => formatAmount(String(value), currency, lang);

/**
 * What each department may spend per document type this year, and what it has actually used. The
 * numbers come from the documents themselves; the only thing set here is the allocated amount.
 */
export function BudgetsPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const lang = appLocale(i18n.language);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [draft, setDraft] = useState<Record<string, string>>({});
  const editable = can('budgets');

  const budgets = useQuery({ queryKey: ['budgets', year], queryFn: () => api<{ items: BudgetLine[] }>(`/budgets?year=${year}`) });
  const save = useMutation({
    mutationFn: (line: BudgetLine) =>
      api('/budgets', {
        method: 'PUT',
        body: {
          departmentId: line.departmentId,
          docTypeId: line.docTypeId,
          fiscalYear: line.fiscalYear,
          allocated: Number(draft[`${line.departmentId}:${line.docTypeId}`] ?? line.allocated),
          currency: line.currency,
        },
      }),
    onSuccess: async () => {
      toast('success', t('budgets.saved'));
      await queryClient.invalidateQueries({ queryKey: ['budgets'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  if (budgets.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (budgets.isError) return <QueryError onRetry={() => void budgets.refetch()} />;

  const items = budgets.data?.items ?? [];
  const groups = new Map<string, Group>();
  for (const line of items) {
    const key = line.departmentId;
    const existing = groups.get(key);
    const name = lang === 'ar' ? line.departmentNameAr : line.departmentNameEn;
    if (existing) {
      existing.lines.push(line);
      existing.allocated += line.allocated;
      existing.spent += line.spent;
      existing.consumed += line.consumed;
      existing.remaining += line.remaining;
    } else {
      groups.set(key, { departmentId: key, name, lines: [line], allocated: line.allocated, spent: line.spent, consumed: line.consumed, remaining: line.remaining, currency: line.currency });
    }
  }
  // A budget manager needs the lines with nothing on them as well: the first ceiling of the year is
  // set on a line that has no money yet, so hiding those leaves no way in. A reader keeps the short
  // list, because an empty line says nothing about what a department may spend.
  const rows = [...groups.values()].filter((g) => editable || g.allocated > 0 || g.spent > 0 || g.consumed > 0);

  return (
    <>
      <FactoryScope />
      <PageHeader title={t('budgets.title')} subtitle={t('budgets.subtitle')} />
      <div className="budgets__year">
        <Button size="sm" variant="secondary" onClick={() => setYear((y) => y - 1)} aria-label={t('budgets.previousYear')}>
          {year - 1}
        </Button>
        <strong className="budgets__year-value">{year}</strong>
        <Button size="sm" variant="secondary" onClick={() => setYear((y) => y + 1)} aria-label={t('budgets.nextYear')}>
          {year + 1}
        </Button>
      </div>
      {rows.length === 0 ? (
        <EmptyState title={t('budgets.empty')} body={editable ? t('budgets.emptyHint') : undefined} />
      ) : (
        <div className="budgets__list">
          {rows.map((group) => (
            <Card key={group.departmentId} title={group.name}>
              <div className="budgets__totals">
                {/* Zero is not an amount here: a line with nothing set aside refuses nothing, so it reads as
                    no limit rather than as 0.00, which is the number a finance manager would read as "nothing". */}
                <span title={group.allocated > 0 ? undefined : t('budgets.noLimitHint')}>
                  <em>{t('budgets.allocated')}</em>
                  {group.allocated > 0 ? money(group.allocated, group.currency, lang) : t('budgets.noLimit')}
                </span>
                <span><em>{t('budgets.spent')}</em>{money(group.spent, group.currency, lang)}</span>
                <span><em>{t('budgets.consumed')}</em>{money(group.consumed, group.currency, lang)}</span>
                <span className={group.allocated > 0 && group.remaining < 0 ? 'budgets__over' : undefined}>
                  <em>{t('budgets.remaining')}</em>
                  {/* With no ceiling there is no remaining figure to be missing: the two cells say the same thing. */}
                  {group.allocated > 0 ? money(group.remaining, group.currency, lang) : t('budgets.noLimit')}
                </span>
              </div>
              <ul className="budgets__lines">
                {group.lines.map((line) => {
                  const key = `${line.departmentId}:${line.docTypeId}`;
                  const used = line.allocated > 0 ? Math.min(100, Math.round(((line.spent + line.consumed) / line.allocated) * 100)) : 0;
                  const over = line.allocated > 0 && line.spent + line.consumed > line.allocated;
                  return (
                    <li key={key} className="budgets__line">
                      <span className="budgets__type">{lang === 'ar' ? line.typeNameAr : line.typeNameEn}</span>
                      <span className="budgets__bar">
                        <span className={over ? 'budgets__bar-fill budgets__bar-fill--over' : 'budgets__bar-fill'} style={{ inlineSize: `${used}%` }} />
                      </span>
                      <span className="budgets__used">{line.allocated > 0 ? `${used}%` : '\u2014'}</span>
                      <span className="budgets__numbers">
                        {line.allocated > 0 ? `${money(line.spent + line.consumed, line.currency, lang)} / ${money(line.allocated, line.currency, lang)}` : money(line.spent + line.consumed, line.currency, lang)}
                      </span>
                      {editable ? (
                        <span className="budgets__edit">
                          <Input
                            label={t('budgets.setAllocated', { type: lang === 'ar' ? line.typeNameAr : line.typeNameEn })}
                            value={draft[key] ?? (line.allocated > 0 ? String(line.allocated) : '')}
                            onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                            inputMode="decimal"
                          />
                          <Button size="sm" onClick={() => save.mutate(line)} disabled={save.isPending}>
                            {t('common.save')}
                          </Button>
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
