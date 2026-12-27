import type { AccessRule } from '../../../shared/api/types';
import type { PayloadDto } from '../../../shared/payload';
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { QueryError, SkeletonRows } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { queries } from '../../../shared/api/queries';
import { useAuth } from '../../../shared/auth/AuthContext';
import '.././RulesPage.css';
import { useRulesController } from './useRulesController';
import { RulesListCard, RulesWhyCard, RulesWhoCard } from './RulesCards';
import { RulesHistoryCard } from './RulesHistoryCard';
import { RulesDraftDialog } from './RulesDraftDialog';
import { toDraft } from './ToDraft';
import { termsOf } from './TermsOf';

export function RulesPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const mayWrite = can('rulesManage');
  const catalog = useQuery({ queryKey: ['rules'], queryFn: queries.rules });
  const stages = useQuery({ queryKey: ['rules-stages'], queryFn: () => queries.ruleStages() });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments });
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types });
  const history = useQuery({ queryKey: ['rules-history'], queryFn: () => queries.ruleHistory() });
  const c = useRulesController(mayWrite);
  const who = useQuery({ queryKey: ['rules-who', c.whoUser], queryFn: () => queries.rulesWhoPerson(c.whoUser), enabled: Boolean(c.whoUser) });
  const manual = useMemo(() => (catalog.data?.rules ?? []).filter((r) => r.origin === 'manual'), [catalog.data]);
  const generatedCount = (catalog.data?.rules.length ?? 0) - manual.length;
  const rules = useMemo(() => {
    const all = c.showGenerated ? (catalog.data?.rules ?? []) : manual;
    if (!c.filter.trim()) return all;
    const needle = c.filter.trim().toLowerCase();
    return all.filter((r) => r.action.toLowerCase().includes(needle) || r.code.toLowerCase().includes(needle) || (r.note ?? '').toLowerCase().includes(needle));
  }, [catalog.data, manual, c.showGenerated, c.filter]);
  const wordsOf = (snapshot: {[key: string]: unknown} | null) => snapshot ? String((snapshot as PayloadDto).code ?? '') : '';
  if (catalog.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (catalog.isError) return <QueryError onRetry={() => { void catalog.refetch(); }} />;
  const onEdit = (rule: AccessRule) => {
    if (!rule) { c.setEditingId(null); c.setDraft({ subject: { kind: 'person' }, action: '', resource: { kind: 'global' }, effect: 'allow', priority: 0 }); c.setCondition({ mode: 'all', terms: [] }); return; }
    c.setEditingId(rule.id); c.setDraft(toDraft(rule)); c.setCondition(termsOf(rule.condition));
  };
  return (
    <div className="rules">
      <PageHeader title={t('rules.title')} subtitle={t('rules.intro')} />
      <RulesListCard catalog={catalog} c={c} mayWrite={mayWrite} manual={manual} generatedCount={generatedCount} rules={rules} onEdit={onEdit} />
      <RulesWhyCard c={c} users={users} catalog={catalog} sentenceOf={() => ''} />
      <RulesWhoCard c={c} users={users} who={who} />
      <RulesHistoryCard history={history} wordsOf={wordsOf} />
      <RulesDraftDialog c={c} catalog={catalog} users={users} sites={sites} departments={departments} types={types} stages={stages} ar={i18n.language === 'ar'} />
    </div>
  );
}
