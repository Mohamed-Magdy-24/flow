import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, Input } from '../../design-system/components';
import { formatAmount } from '../../shared/format';
import type { BudgetGroup } from './useBudgetsPage';

const money = (value: number, currency: string, lang: string) =>
  formatAmount(String(value), currency, lang);

export function BudgetGroups({
  rows, editable, lang, draft, setDraft, save, saveError,
}: {
  rows: BudgetGroup[];
  editable: boolean;
  lang: string;
  draft: {[key: string]: string};
  setDraft: (draft: {[key: string]: string}) => void;
  save: { isPending: boolean; mutate: (line: BudgetGroup['lines'][number]) => void };
  saveError: { line: BudgetGroup['lines'][number]; fields: {[key: string]: string} } | null;
}) {
  const { t } = useTranslation();
  if (rows.length === 0) {
    return <EmptyState title={t('budgets.empty')} body={editable ? t('budgets.emptyHint') : undefined} />;
  }
  return (
    <div className="budgets__list">
      {rows.map((group) => (
        <Card key={group.departmentId} title={group.name}>
          <BudgetTotals group={group} lang={lang} />
          <BudgetLines group={group} editable={editable} lang={lang} draft={draft}
            setDraft={setDraft} save={save} saveError={saveError} />
        </Card>
      ))}
    </div>
  );
}

function BudgetTotals({ group, lang }: { group: BudgetGroup; lang: string }) {
  const { t } = useTranslation();
  return (
    <div className="budgets__totals">
      <span title={group.allocated > 0 ? undefined : t('budgets.noLimitHint')}>
        <em>{t('budgets.allocated')}</em>
        {group.allocated > 0 ? money(group.allocated, group.currency, lang) : t('budgets.noLimit')}
      </span>
      <span><em>{t('budgets.spent')}</em>{money(group.spent, group.currency, lang)}</span>
      <span><em>{t('budgets.consumed')}</em>{money(group.consumed, group.currency, lang)}</span>
      <span className={group.allocated > 0 && group.remaining < 0 ? 'budgets__over' : undefined}>
        <em>{t('budgets.remaining')}</em>
        {group.allocated > 0 ? money(group.remaining, group.currency, lang) : t('budgets.noLimit')}
      </span>
    </div>
  );
}
function BudgetLines({
  group, editable, lang, draft, setDraft, save, saveError,
}: {
  group: BudgetGroup;
  editable: boolean;
  lang: string;
  draft: {[key: string]: string};
  setDraft: (draft: {[key: string]: string}) => void;
  save: { isPending: boolean; mutate: (line: BudgetGroup['lines'][number]) => void };
  saveError: { line: BudgetGroup['lines'][number]; fields: {[key: string]: string} } | null;
}) {
  const { t } = useTranslation();
  return (
    <ul className="budgets__lines">
      {group.lines.map((line) => {
        const key = `${line.departmentId}:${line.docTypeId}`;
        const used = line.allocated > 0
          ? Math.min(100, Math.round(((line.spent + line.consumed) / line.allocated) * 100)) : 0;
        const over = line.allocated > 0 && line.spent + line.consumed > line.allocated;
        return (
          <li key={key} className="budgets__line">
            <span className="budgets__type">{lang === 'ar' ? line.typeNameAr : line.typeNameEn}</span>
            <span className="budgets__bar">
              <span className={over ? 'budgets__bar-fill budgets__bar-fill--over' : 'budgets__bar-fill'}
                style={{ inlineSize: `${used}%` }} />
            </span>
            <span className="budgets__used">{line.allocated > 0 ? `${used}%` : '\u2014'}</span>
            <span className="budgets__numbers">
              {line.allocated > 0
                ? `${money(line.spent + line.consumed, line.currency, lang)} / ${money(line.allocated, line.currency, lang)}`
                : money(line.spent + line.consumed, line.currency, lang)}
            </span>
            {editable && (
              <span className="budgets__edit">
                <Input label={t('budgets.setAllocated', { type: lang === 'ar' ? line.typeNameAr : line.typeNameEn })}
                  value={draft[key] ?? (line.allocated > 0 ? String(line.allocated) : '')}
                  onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} inputMode="decimal" optional
                  error={saveError && saveError.line.departmentId === line.departmentId && saveError.line.docTypeId === line.docTypeId
                    ? saveError.fields.allocated ?? saveError.fields.currency
                    : undefined} />
                <Button size="sm" onClick={() => save.mutate(line)} disabled={save.isPending}>
                  {t('common.save')}
                </Button>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
