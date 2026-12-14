import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Trans } from 'react-i18next';
import { DateText } from '../../shared/DateText';
import { DateTimeField } from '../../shared/DateTimeField';
import { Badge, Button, Card, Dialog, EmptyState, Input, QueryError, Select, SkeletonRows, Table, type Column, useToast } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import type { AccessRule, PersonAccessRow, RuleBody, RuleCondition, WhyRow } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import './RulesPage.css';

const ROLE_CODES = [
  'standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant', 'accounts_supervisor',
  'accounts_manager', 'finance_manager', 'treasury_manager', 'treasury_officer', 'cfo', 'gm',
  'purchasing_manager', 'purchasing_officer', 'system_admin', 'administrator',
];

const SUBJECT_KINDS = ['person', 'role', 'department', 'factory', 'everyone'] as const;
const FACTS = ['paper.amount', 'paper.type', 'paper.department', 'paper.factory', 'paper.status', 'paper.creator', 'paper.step', 'person.role', 'person.department', 'person.factory', 'now'] as const;
const OPS = ['eq', 'neq', 'lt', 'lte', 'gt', 'gte', 'in', 'notIn', 'isNull', 'notNull'] as const;
const NO_VALUE_OPS = new Set(['isNull', 'notNull']);
const LIST_OPS = new Set(['in', 'notIn']);

interface Term { fact: string; op: string; value: string }

/** What the editor holds for a condition: the terms, and whether they must all hold or any of them. */
interface ConditionDraft { mode: 'all' | 'any'; terms: Term[] }

const emptyCondition = (): ConditionDraft => ({ mode: 'all', terms: [] });

function termsOf(condition: unknown): ConditionDraft {
  if (!condition || typeof condition !== 'object') return emptyCondition();
  const c = condition as Record<string, unknown>;
  const mode: 'all' | 'any' = Array.isArray(c.any) ? 'any' : 'all';
  const list = (Array.isArray(c.all) ? c.all : Array.isArray(c.any) ? c.any : [c]) as Record<string, unknown>[];
  const terms = list
    .filter((t) => typeof t.fact === 'string')
    .map((t) => ({ fact: String(t.fact), op: String(t.op ?? 'eq'), value: Array.isArray(t.value) ? t.value.join(', ') : t.value === undefined ? '' : String(t.value) }));
  return { mode, terms };
}

function toCondition(draft: ConditionDraft): RuleCondition | null {
  const leaves = draft.terms
    .filter((t) => t.fact && t.op)
    .map((t) => {
      if (NO_VALUE_OPS.has(t.op)) return { fact: t.fact, op: t.op };
      const numeric = t.fact === 'paper.amount' || t.fact === 'paper.step';
      if (LIST_OPS.has(t.op)) {
        const parts = t.value.split(',').map((v) => v.trim()).filter(Boolean);
        return { fact: t.fact, op: t.op, value: numeric ? parts.map(Number) : parts };
      }
      return { fact: t.fact, op: t.op, value: numeric && t.value !== '' ? Number(t.value) : t.value };
    });
  if (leaves.length === 0) return null;
  if (leaves.length === 1) return leaves[0] as RuleCondition;
  return draft.mode === 'any' ? { any: leaves as RuleCondition[] } : { all: leaves as RuleCondition[] };
}
const RESOURCE_KINDS = ['global', 'factory', 'ownFactories', 'department', 'ownDepartment', 'documentType', 'step', 'paper', 'field', 'route'] as const;

const emptyDraft = (): RuleBody => ({ subject: { kind: 'everyone' }, action: 'documents.viewAmount', resource: { kind: 'global' }, effect: 'deny' });

/**
 * The rules screen: the rules themselves with a hard deny marked as its own kind of row, the why
 * panel that answers for one person and one paper which rules applied in order and which decided,
 * who can do what for a person, and the change log. Everything here is a real API call.
 */
export function RulesPage() {
  const { t, i18n } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const mayWrite = can('rulesManage');

  const catalog = useQuery({ queryKey: ['rules'], queryFn: queries.rules });
  const stages = useQuery({ queryKey: ['rules-stages'], queryFn: () => queries.ruleStages() });
  const users = useQuery({ queryKey: ['users'], queryFn: queries.users });
  const sites = useQuery({ queryKey: ['sites'], queryFn: queries.sites });
  const departments = useQuery({ queryKey: ['departments'], queryFn: queries.departments });
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types });
  const history = useQuery({ queryKey: ['rules-history'], queryFn: () => queries.ruleHistory() });

  const [filter, setFilter] = useState('');
  const [showGenerated, setShowGenerated] = useState(false);
  const [draft, setDraft] = useState<RuleBody | null>(null);
  const [condition, setCondition] = useState<ConditionDraft>(emptyCondition());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search] = useSearchParams();
  const grantStepId = search.get('stepId');

  // The cycle board links here with the stage in the query, so the one mechanism for granting a stage
  // to a named person is one click from the stage it grants.
  useEffect(() => {
    if (!grantStepId || !mayWrite) return;
    setEditingId(null);
    setDraft({ subject: { kind: 'person' }, action: 'documents.approve', resource: { kind: 'step', stepId: grantStepId }, effect: 'allow' });
    setCondition(emptyCondition());
  }, [grantStepId, mayWrite]);

  const [whyUser, setWhyUser] = useState('');
  const [whyPaper, setWhyPaper] = useState('');
  const [whyAction, setWhyAction] = useState('documents.viewAmount');
  const [why, setWhy] = useState<WhyRow[] | null>(null);
  const [whoUser, setWhoUser] = useState('');

  const siteCode = (id: string | null) => (id ? sites.data?.items.find((s) => s.id === id)?.code ?? '?' : '');
  const siteName = (id: string | null) => {
    const s = id ? sites.data?.items.find((x) => x.id === id) : undefined;
    return s ? (ar ? s.nameAr : s.nameEn) : '';
  };
  const userName = (id: string | null) => (id ? users.data?.items.find((u) => u.id === id)?.fullName ?? '?' : '');
  const departmentName = (id: string | null) => {
    const d = id ? departments.data?.items.find((x) => x.id === id) : undefined;
    return d ? (ar ? d.nameAr : d.nameEn) : '';
  };
  const typeName = (id: string | null) => {
    const ty = id ? types.data?.items.find((x) => x.id === id) : undefined;
    return ty ? (ar ? ty.nameAr : ty.nameEn) : '';
  };

  const describeSubject = (r: AccessRule) => {
    const kind = t(`rules.subject.${r.subject.kind}`);
    if (r.subject.kind === 'person') return `${kind}: ${userName(r.subject.userId)}`;
    if (r.subject.kind === 'role') return `${kind}: ${r.subject.roleCode ? t(`roles.${r.subject.roleCode}`) : ''}`;
    if (r.subject.kind === 'factory') return `${kind}: ${siteCode(r.subject.siteId)}`;
    if (r.subject.kind === 'department') return `${kind}: ${departmentName(r.subject.departmentId)}`;
    return kind;
  };

  // The column names the thing itself - "Purchase Requisition", not "a document type" - because that
  // is what the person reading it is looking for.
  const describeResource = (r: AccessRule) => {
    if (r.resource.kind === 'route') return `${siteCode(r.resource.siteId)} ${i18n.language === 'ar' ? '←' : '→'} ${siteCode(r.resource.counterpartSiteId)}`;
    if (r.resource.kind === 'factory') return siteCode(r.resource.siteId);
    if (r.resource.kind === 'department') return departmentName(r.resource.departmentId);
    if (r.resource.kind === 'documentType') return typeName(r.resource.documentTypeId);
    if (r.resource.kind === 'field' || r.resource.kind === 'report' || r.resource.kind === 'screen') return r.resource.name ?? t(`rules.resource.${r.resource.kind}`);
    return t(`rules.resource.${r.resource.kind}`);
  };

  const setTerm = (index: number, patch: Partial<Term>) =>
    setCondition((c) => ({ ...c, terms: c.terms.map((term, i) => (i === index ? { ...term, ...patch } : term)) }));

  const subjectWords = (subject: AccessRule['subject']) => {
    const name = subject.kind === 'person' ? userName(subject.userId) : subject.kind === 'department' ? departmentName(subject.departmentId) : '';
    const role = subject.roleCode ? t(`roles.${subject.roleCode}`) : '';
    return t(`rules.subjectWord.${subject.kind}`, { name, role, code: siteCode(subject.siteId) });
  };

  const RESOURCE_WORD: Record<string, string> = {
    global: 'everything', factory: 'oneFactory', ownFactories: 'ownFactories', department: 'oneDepartment',
    ownDepartment: 'ownDepartment', documentType: 'type', paper: 'onePaper', field: 'oneField',
    report: 'aReport', screen: 'aScreen', route: 'route',
  };

  const resourceWords = (resource: AccessRule['resource']) => {
    const key = RESOURCE_WORD[resource.kind] ?? 'everything';
    const name =
      resource.kind === 'documentType' ? typeName(resource.documentTypeId)
        : resource.kind === 'department' ? departmentName(resource.departmentId)
          : resource.kind === 'factory' ? siteCode(resource.siteId)
            : resource.kind === 'field' || resource.kind === 'report' || resource.kind === 'screen' ? (resource.name ?? '')
              : '';
    return t(`rules.resourceWord.${key}`, { name, from: siteCode(resource.siteId), to: siteCode(resource.counterpartSiteId) });
  };

  // One sentence for a rule: who it is about, what it covers, what it does, and when it applies.
  const wordsOf = (snapshot: Record<string, unknown> | null) => {
    if (!snapshot) return '';
    const r = snapshot as unknown as { subject?: AccessRule['subject']; resource?: AccessRule['resource']; action?: string; effect?: 'allow' | 'deny'; condition?: unknown };
    if (!r.subject || !r.resource || !r.action) return (snapshot.code as string) ?? '';
    return sentenceOf({ subject: r.subject, resource: r.resource, action: r.action, effect: r.effect ?? 'allow', condition: r.condition ?? null });
  };

  const sentenceOf = (rule: { subject: AccessRule['subject']; action: string; resource: AccessRule['resource']; effect: 'allow' | 'deny'; condition: unknown }) => {
    const base = t('rules.sentence', {
      effect: t(`rules.effect.${rule.effect}`),
      action: rule.action,
      resource: resourceWords(rule.resource),
      subject: subjectWords(rule.subject),
    });
    const when = rule.condition ? describeCondition(rule.condition, t, true) : '';
    return when ? t('rules.sentenceWhen', { sentence: base, condition: when }) : base;
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!draft) return;
      const body: RuleBody = {
        ...draft,
        condition: toCondition(condition),
        expiresAt: draft.expiresAt ? new Date(draft.expiresAt).toISOString() : null,
      };
      if (editingId) await queries.updateRule(editingId, body);
      else await queries.createRule(body);
    },
    onSuccess: async () => {
      setDraft(null);
      setEditingId(null);
      toast('success', t('rules.saved'));
      await queryClient.invalidateQueries({ queryKey: ['rules'] });
      await queryClient.invalidateQueries({ queryKey: ['rules-history'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => queries.deleteRule(id),
    onSuccess: async () => {
      toast('success', t('rules.deleted'));
      await queryClient.invalidateQueries({ queryKey: ['rules'] });
      await queryClient.invalidateQueries({ queryKey: ['rules-history'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  const askWhy = useMutation({
    mutationFn: () => queries.rulesWhy({ userId: whyUser, ...(whyPaper ? { documentId: whyPaper } : {}), ...(whyAction ? { action: whyAction } : {}) }),
    onSuccess: (answer) => setWhy(answer.rows),
    onError: (e) => toast('error', apiError(e)),
  });

  const who = useQuery({
    queryKey: ['rules-who', whoUser],
    queryFn: () => queries.rulesWhoPerson(whoUser),
    enabled: Boolean(whoUser),
  });

  // The list opens on the rules a person can act on. The rules the access screen writes are many and
  // are all "allow", so they sit behind a toggle that says how many there are.
  const manual = useMemo(() => (catalog.data?.rules ?? []).filter((r) => r.origin === 'manual'), [catalog.data]);
  const generatedCount = (catalog.data?.rules.length ?? 0) - manual.length;
  const rules = useMemo(() => {
    const all = showGenerated ? (catalog.data?.rules ?? []) : manual;
    if (!filter.trim()) return all;
    const needle = filter.trim().toLowerCase();
    return all.filter((r) => r.action.toLowerCase().includes(needle) || r.code.toLowerCase().includes(needle) || (r.note ?? '').toLowerCase().includes(needle));
  }, [catalog.data, manual, showGenerated, filter]);

  if (catalog.isLoading) return <SkeletonRows label={t('common.loading')} />;
  if (catalog.isError) return <QueryError onRetry={() => { void catalog.refetch(); }} />;

  const effectCell = (r: AccessRule) =>
    r.hardDeny ? (
      <span className="rule-effect">
        <Badge tone="danger">{t('rules.effect.hardDeny')}</Badge>
      </span>
    ) : (
      <Badge tone={r.effect === 'allow' ? 'success' : 'warning'}>{t(`rules.effect.${r.effect}`)}</Badge>
    );

  const columns: Column<AccessRule>[] = [
    { key: 'action', header: t('rules.column.action'), render: (r) => <span className="rule-action" dir="ltr">{r.action}</span> },
    { key: 'subject', header: t('rules.column.subject'), render: (r) => describeSubject(r) },
    { key: 'resource', header: t('rules.column.resource'), render: (r) => describeResource(r) },
    { key: 'when', header: t('rules.column.when'), render: (r) => (r.condition ? describeCondition(r.condition, t) : '') },
    { key: 'effect', header: t('rules.column.effect'), render: effectCell },
    { key: 'origin', header: t('rules.column.origin'), render: (r) => t(`rules.origin.${r.origin}`) },
    { key: 'priority', header: t('rules.column.priority'), render: (r) => String(r.priority) },
    {
      key: 'expires',
      header: t('rules.column.expires'),
      render: (r) => (r.expiresAt ? <DateText value={r.expiresAt} /> : t('rules.never')),
    },
    {
      key: 'edit',
      header: '',
      render: (r) =>
        mayWrite && r.origin === 'manual' ? (
          <span className="rule-actions">
            <Button variant="ghost" onClick={() => { setEditingId(r.id); setDraft(toDraft(r)); setCondition(termsOf(r.condition)); }}>{t('common.edit')}</Button>
            <Button variant="ghost" onClick={() => remove.mutate(r.id)}>{t('common.delete')}</Button>
          </span>
        ) : null,
    },
  ];

  const whoColumns: Column<PersonAccessRow>[] = [
    { key: 'action', header: t('rules.column.action'), render: (r) => <span dir="ltr">{r.action}</span> },
    {
      key: 'answer',
      header: t('rules.who.answer'),
      render: (r) => (r.allowed ? <Badge tone="success">{t('rules.who.allowed')}</Badge> : <Badge tone="neutral">{t('rules.who.refused')}</Badge>),
    },
    { key: 'rule', header: t('rules.why.decidedBy'), render: (r) => (r.hardDeny ? <Badge tone="danger">{t('rules.effect.hardDeny')}</Badge> : <span dir="ltr" className="rule-code">{r.ruleCode ?? t('rules.why.noRule')}</span>) },
  ];

  return (
    <div className="rules">
      <PageHeader title={t('rules.title')} subtitle={t('rules.intro')} />

      <Card title={t('rules.listTitle')}>
        <div className="rules__row">
          <Input label={t('rules.search')} placeholder={t('rules.searchHint')} value={filter} onChange={(e) => setFilter(e.target.value)} />
          <Button variant="secondary" onClick={() => setShowGenerated((v) => !v)}>
            {showGenerated ? t('rules.generatedShown') : t('rules.generatedToggle', { count: generatedCount })}
          </Button>
          {mayWrite ? (
            <Button variant="primary" onClick={() => { setEditingId(null); setDraft(emptyDraft()); setCondition(emptyCondition()); }}>{t('rules.new')}</Button>
          ) : null}
        </div>
        {!showGenerated && manual.length === 0 ? <p className="rules__hint">{t('rules.manualOnly')}</p> : null}
        <Table columns={columns} rows={rules} rowKey={(r) => r.id} />
      </Card>

      <Card title={t('rules.why.title')}>
        <p className="rules__hint">{t('rules.why.intro')}</p>
        <div className="rules__row">
          <Select label={t('rules.why.person')} value={whyUser} onChange={(e) => setWhyUser(e.target.value)}>
            <option value="">{t('rules.choose')}</option>
            {(users.data?.items ?? []).map((u) => (
              <option key={u.id} value={u.id}>{u.fullName}</option>
            ))}
          </Select>
          <Input label={t('rules.why.paper')} value={whyPaper} onChange={(e) => setWhyPaper(e.target.value)} placeholder={t('rules.why.paperHint')} />
          <Select label={t('rules.why.action')} value={whyAction} onChange={(e) => setWhyAction(e.target.value)}>
            {(catalog.data?.actions ?? []).map((a) => (
              <option key={a.code} value={a.code}>{a.code}</option>
            ))}
          </Select>
          <Button variant="secondary" disabled={!whyUser} onClick={() => askWhy.mutate()}>{t('rules.why.ask')}</Button>
        </div>
        {why && why.length === 0 ? <EmptyState title={t('rules.why.empty')} /> : null}
        {why && why.length > 0 ? (
          <div className="why">
            {why.map((row) => (
              <div className="why__answer" key={row.action}>
                <div className="why__headline">
                  <span dir="ltr" className="rule-code">{row.action}</span>
                  {row.allowed ? <Badge tone="success">{t('rules.why.allowed')}</Badge> : <Badge tone="danger">{t('rules.why.refused')}</Badge>}
                  <span className="why__reason">
                    {row.reason === 'no-matching-rule'
                      ? t('rules.why.noRuleSentence')
                      : row.reason === 'hard-deny'
                        ? t('rules.why.hardDenyNamed', { sentence: sentenceOf(row.rules[0] as never) })
                        : t('rules.why.sentenceNamed', { sentence: sentenceOf(row.rules[0] as never) })}
                  </span>
                </div>
                {row.rules.length > 0 ? (
                  <ol className="why__rules">
                    {row.rules.map((line) => (
                      <li key={line.code} className={line.decided ? 'why__rule why__rule--decided' : 'why__rule'}>
                        <span className="why__sentence">{sentenceOf(line)}</span>
                        {line.hardDeny ? <Badge tone="danger">{t('rules.effect.hardDeny')}</Badge> : <Badge tone={line.effect === 'allow' ? 'success' : 'warning'}>{t(`rules.effect.${line.effect}`)}</Badge>}
                        {line.decided ? <Badge tone="info">{t('rules.why.decided')}</Badge> : null}
                        <span dir="ltr" className="rule-code why__code">{line.code}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {row.expired.length > 0 ? <p className="rules__hint">{t('rules.why.expired', { codes: row.expired.join(', ') })}</p> : null}
              </div>
            ))}
          </div>
        ) : null}
      </Card>

      <Card title={t('rules.who.title')}>
        <p className="rules__hint">{t('rules.who.intro')}</p>
        <div className="rules__row">
          <Select label={t('rules.why.person')} value={whoUser} onChange={(e) => setWhoUser(e.target.value)}>
            <option value="">{t('rules.choose')}</option>
            {(users.data?.items ?? []).map((u) => (
              <option key={u.id} value={u.id}>{u.fullName}</option>
            ))}
          </Select>
        </div>
        {who.data ? (
          <>
            <p className="rules__hint">
              {who.data.person.name} · {who.data.person.roles.map((r) => t(`roles.${r}`)).join(', ')} · {who.data.person.siteCodes.join(', ')}
            </p>
            <Table columns={whoColumns} rows={who.data.rows} rowKey={(r) => r.action} />
          </>
        ) : null}
      </Card>

      <Card title={t('rules.history.title')}>
        <p className="rules__hint">{t('rules.history.intro')}</p>
        {(history.data?.entries ?? []).length === 0 ? (
          <EmptyState title={t('rules.history.empty')} />
        ) : (
          <ul className="rules__history">
            {(history.data?.entries ?? []).map((e, index) => (
              <li key={`${e.at}-${index}`}>
                <span className="rules__history__what">
                  {e.action === 'delete'
                    ? t('rules.history.removedWords', { sentence: wordsOf(e.before) })
                    : e.action === 'update'
                      ? t('rules.history.changedWords', { before: wordsOf(e.before), after: wordsOf(e.after) })
                      : t('rules.history.createdWords', { sentence: wordsOf(e.after) })}
                </span>
                <span className="rules__history__who">
                  <Trans i18nKey="rules.history.by" values={{ name: e.actorName ?? '' }} components={{ date: <DateText value={e.at} withTime /> }} />
                </span>
                <span className="rule-code why__code" dir="ltr">{(e.after?.code as string) ?? (e.before?.code as string) ?? ''}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {draft ? (
        <Dialog
          title={editingId ? t('rules.edit') : t('rules.new')}
          onClose={() => { setDraft(null); setEditingId(null); }}
          actions={
            <>
              <Button variant="ghost" onClick={() => { setDraft(null); setEditingId(null); }}>{t('common.cancel')}</Button>
              <Button variant="primary" disabled={save.isPending} onClick={() => save.mutate()}>{t('common.save')}</Button>
            </>
          }
        >
          <div className="rules__form">
            <Select
              label={t('rules.field.subject')}
              value={draft.subject.kind}
              onChange={(e) => setDraft({ ...draft, subject: { kind: e.target.value as RuleBody['subject']['kind'] } })}
            >
              {SUBJECT_KINDS.map((k) => (
                <option key={k} value={k}>{t(`rules.subject.${k}`)}</option>
              ))}
            </Select>
            {draft.subject.kind === 'person' ? (
              <Select label={t('rules.field.person')} value={draft.subject.userId ?? ''} onChange={(e) => setDraft({ ...draft, subject: { ...draft.subject, userId: e.target.value } })}>
                <option value="">{t('rules.choose')}</option>
                {(users.data?.items ?? []).map((u) => (
                  <option key={u.id} value={u.id}>{u.fullName}</option>
                ))}
              </Select>
            ) : null}
            {draft.subject.kind === 'role' ? (
              <Select label={t('rules.field.role')} value={draft.subject.roleCode ?? ''} onChange={(e) => setDraft({ ...draft, subject: { ...draft.subject, roleCode: e.target.value } })}>
                <option value="">{t('rules.choose')}</option>
                {ROLE_CODES.map((r) => (
                  <option key={r} value={r}>{t(`roles.${r}`)}</option>
                ))}
              </Select>
            ) : null}
            {draft.subject.kind === 'factory' ? (
              <Select label={t('rules.field.factory')} value={draft.subject.siteId ?? ''} onChange={(e) => setDraft({ ...draft, subject: { ...draft.subject, siteId: e.target.value } })}>
                <option value="">{t('rules.choose')}</option>
                {(sites.data?.items ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{siteName(s.id)}</option>
                ))}
              </Select>
            ) : null}
            {draft.subject.kind === 'department' ? (
              <Select label={t('rules.field.department')} value={draft.subject.departmentId ?? ''} onChange={(e) => setDraft({ ...draft, subject: { ...draft.subject, departmentId: e.target.value } })}>
                <option value="">{t('rules.choose')}</option>
                {(departments.data?.items ?? []).map((d) => (
                  <option key={d.id} value={d.id}>{ar ? d.nameAr : d.nameEn}</option>
                ))}
              </Select>
            ) : null}

            <Select label={t('rules.field.action')} value={draft.action} onChange={(e) => setDraft({ ...draft, action: e.target.value })}>
              {(catalog.data?.actions ?? []).map((a) => (
                <option key={a.code} value={a.code}>{a.code}</option>
              ))}
            </Select>

            <Select
              label={t('rules.field.resource')}
              value={draft.resource.kind}
              onChange={(e) => setDraft({ ...draft, resource: { kind: e.target.value } })}
            >
              {/* An action is a capability code on purpose: an administrator writing a rule reads the
                  name the product's own engine uses, not a word somebody translated for a screen. */}
              {RESOURCE_KINDS.map((k) => (
                <option key={k} value={k}>{t(`rules.resource.${k}`)}</option>
              ))}
            </Select>
            {draft.resource.kind === 'factory' ? (
              <Select label={t('rules.field.factory')} value={draft.resource.siteId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, siteId: e.target.value } })}>
                <option value="">{t('rules.choose')}</option>
                {(sites.data?.items ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{siteName(s.id)}</option>
                ))}
              </Select>
            ) : null}
            {draft.resource.kind === 'department' ? (
              <Select label={t('rules.field.department')} value={draft.resource.departmentId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, departmentId: e.target.value } })}>
                <option value="">{t('rules.choose')}</option>
                {(departments.data?.items ?? []).map((d) => (
                  <option key={d.id} value={d.id}>{ar ? d.nameAr : d.nameEn}</option>
                ))}
              </Select>
            ) : null}
            {draft.resource.kind === 'step' ? (
              <Select
                label={t('rules.field.stage')}
                value={draft.resource.stepId ?? ''}
                onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, stepId: e.target.value } })}
              >
                <option value="">{t('rules.choose')}</option>
                {(stages.data?.items ?? []).map((st) => (
                  <option key={st.id} value={st.id}>
                    {/* The role is read the way it is read everywhere else, not as its key. */}
                    {`${st.typeCodes.join('/')} · ${t('rules.stageNo', { n: st.stepNo })} · ${t(`roles.${st.roleCode}`, { defaultValue: st.roleCode })}`}
                  </option>
                ))}
              </Select>
            ) : null}
            {draft.resource.kind === 'documentType' ? (
              <Select label={t('rules.field.type')} value={draft.resource.documentTypeId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, documentTypeId: e.target.value } })}>
                <option value="">{t('rules.choose')}</option>
                {(types.data?.items ?? []).map((ty) => (
                  <option key={ty.id} value={ty.id}>{ar ? ty.nameAr : ty.nameEn}</option>
                ))}
              </Select>
            ) : null}
            {draft.resource.kind === 'field' ? (
              <Input label={t('rules.field.fieldName')} value={draft.resource.name ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, name: e.target.value } })} placeholder="amount" />
            ) : null}
            {draft.resource.kind === 'paper' ? (
              <Input label={t('rules.field.paperId')} value={draft.resource.paperId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, paperId: e.target.value } })} />
            ) : null}
            {draft.resource.kind === 'route' ? (
              <>
                <Select label={t('rules.field.from')} value={draft.resource.siteId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, siteId: e.target.value } })}>
                  <option value="">{t('rules.choose')}</option>
                  {(sites.data?.items ?? []).map((s) => (
                    <option key={s.id} value={s.id}>{siteName(s.id)}</option>
                  ))}
                </Select>
                <Select label={t('rules.field.to')} value={draft.resource.counterpartSiteId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, counterpartSiteId: e.target.value } })}>
                  <option value="">{t('rules.choose')}</option>
                  {(sites.data?.items ?? []).map((s) => (
                    <option key={s.id} value={s.id}>{siteName(s.id)}</option>
                  ))}
                </Select>
              </>
            ) : null}

            <Select
              label={t('rules.field.effect')}
              value={draft.effect}
              onChange={(e) => {
                const effect = e.target.value as 'allow' | 'deny';
                // Deny means deny: the word the person used does the thing they meant.
                setDraft({ ...draft, effect, hardDeny: effect === 'deny' });
              }}
            >
              <option value="allow">{t('rules.effect.allow')}</option>
              <option value="deny">{t('rules.effect.deny')}</option>
            </Select>
            {draft.effect === 'deny' ? (
              <>
                <p className="rules__hint">{t('rules.field.denyIsFinal')}</p>
                <label className="rules__check">
                  <input
                    type="checkbox"
                    checked={draft.hardDeny === false}
                    onChange={(e) => setDraft({ ...draft, hardDeny: !e.target.checked })}
                  />
                  <span>{t('rules.field.softDeny')}</span>
                </label>
                <p className="rules__hint">{t('rules.field.softDenyHint')}</p>
              </>
            ) : null}

            <div className="rules__condition">
              <h4 className="rules__conditionTitle">{t('rules.condition.title')}</h4>
              <p className="rules__hint">{t('rules.condition.intro')}</p>
              {condition.terms.length > 1 ? (
                <Select label={t('rules.condition.mode')} value={condition.mode} onChange={(e) => setCondition({ ...condition, mode: e.target.value as 'all' | 'any' })}>
                  <option value="all">{t('rules.condition.all')}</option>
                  <option value="any">{t('rules.condition.any')}</option>
                </Select>
              ) : null}
              {condition.terms.map((term, index) => (
                <div className="rules__term" key={`term-${index}`}>
                  <Select label={t('rules.condition.fact')} value={term.fact} onChange={(e) => setTerm(index, { fact: e.target.value })}>
                    {FACTS.map((f) => (
                      <option key={f} value={f}>{t(`rules.fact.${f}`)}</option>
                    ))}
                  </Select>
                  <Select label={t('rules.condition.op')} value={term.op} onChange={(e) => setTerm(index, { op: e.target.value })}>
                    {OPS.map((o) => (
                      <option key={o} value={o}>{t(`rules.op.${o}`)}</option>
                    ))}
                  </Select>
                  {NO_VALUE_OPS.has(term.op) ? null : (
                    <Input
                      label={t('rules.condition.value')}
                      type={term.fact === 'paper.amount' || term.fact === 'paper.step' ? 'number' : 'text'}
                      value={term.value}
                      onChange={(e) => setTerm(index, { value: e.target.value })}
                    />
                  )}
                  <Button variant="ghost" onClick={() => setCondition({ ...condition, terms: condition.terms.filter((_, i) => i !== index) })}>
                    {t('rules.condition.remove')}
                  </Button>
                </div>
              ))}
              <Button
                variant="secondary"
                onClick={() => setCondition({ ...condition, terms: [...condition.terms, { fact: 'paper.amount', op: 'gt', value: '' }] })}
              >
                {t('rules.condition.add')}
              </Button>
            </div>

            <DateTimeField
              label={t('rules.field.expiry')}
              value={draft.expiresAt ?? ''}
              onChange={(iso) => setDraft({ ...draft, expiresAt: iso })}
              hint={t('rules.field.expiryHint')}
            />
            <Input label={t('rules.field.priority')} type="number" value={String(draft.priority ?? 0)} onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })} />
            <Input label={t('rules.field.note')} value={draft.note ?? ''} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </div>
        </Dialog>
      ) : null}
    </div>
  );
}

/** The condition a rule carried, in words, so the why panel says why that rule was in play at all. */
function describeCondition(condition: unknown, t: (key: string) => string, midSentence = false): string {
  const draft = termsOf(condition);
  const joiner = draft.mode === 'any' ? ' or ' : ' and ';
  return draft.terms
    .map((term) => {
      const label = t(`rules.fact.${term.fact}`);
      const fact = midSentence ? label.charAt(0).toLowerCase() + label.slice(1) : label;
      const op = t(`rules.op.${term.op}`);
      return NO_VALUE_OPS.has(term.op) ? `${fact} ${op}` : `${fact} ${op} ${term.value}`;
    })
    .join(joiner);
}

function toDraft(r: AccessRule): RuleBody {
  return {
    subject: { ...r.subject },
    action: r.action,
    resource: { ...r.resource },
    effect: r.effect,
    hardDeny: r.hardDeny,
    priority: r.priority,
    note: r.note ?? '',
    // The input wants a local wall-clock value; the API takes an instant.
    expiresAt: r.expiresAt ? new Date(new Date(r.expiresAt).getTime() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : null,
  };
}
