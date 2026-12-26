import type { PayloadDto } from '../../../shared/payload';
import { useTranslation, Trans } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Input, Select, Table, type Column } from '../../../design-system/components';
import { DateText } from '../../../shared/DateText';
import type { AccessRule, PersonAccessRow, WhyRow } from '../../../shared/api/types';
import { describeCondition } from './part_14';
import { toDraft } from './part_15';
import { termsOf } from './part_9';

export function RulesListCard({ catalog, c, mayWrite, manual, generatedCount, rules, onEdit }: PayloadDto) {
  const { t } = useTranslation();
  const describeSubject = (r: AccessRule) => `${t(`rules.subject.${r.subject.kind}`)}:${r.subject.kind}`;
  const columns: Column<AccessRule>[] = [
    { key: 'action', header: t('rules.column.action'), render: (r) => <span className="rule-action" dir="ltr">{r.action}</span> },
    { key: 'subject', header: t('rules.column.subject'), render: (r) => describeSubject(r) },
    { key: 'effect', header: t('rules.column.effect'), render: (r) => <Badge tone={r.effect === 'allow' ? 'success' : 'warning'}>{t(`rules.effect.${r.effect}`)}</Badge> },
    { key: 'edit', header: '', render: (r) => mayWrite && r.origin === 'manual'
      ? <span className="rule-actions"><Button variant="ghost" onClick={() => onEdit(r)}>{t('common.edit')}</Button></span> : null },
  ];
  return (
    <Card title={t('rules.listTitle')}>
      <div className="rules__row">
        <Input label={t('rules.search')} placeholder={t('rules.searchHint')} value={c.filter} onChange={(e) => c.setFilter(e.target.value)} />
        <Button variant="secondary" onClick={() => c.setShowGenerated((v: boolean) => !v)}>{c.showGenerated ? t('rules.generatedShown') : t('rules.generatedToggle', { count: generatedCount })}</Button>
        {mayWrite ? <Button variant="primary" onClick={() => onEdit(null)}>{t('rules.new')}</Button> : null}
      </div>
      <Table columns={columns} rows={rules} rowKey={(r) => r.id} />
    </Card>
  );
}

export function RulesWhyCard({ c, users, catalog, sentenceOf }: PayloadDto) {
  const { t } = useTranslation();
  return (
    <Card title={t('rules.why.title')}>
      <p className="rules__hint">{t('rules.why.intro')}</p>
      <div className="rules__row">
        <Select label={t('rules.why.person')} value={c.whyUser} onChange={(e) => c.setWhyUser(e.target.value)}><option value="">{t('rules.choose')}</option>{(users.data?.items ?? []).map((u: PayloadDto) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select>
        <Input label={t('rules.why.paper')} value={c.whyPaper} onChange={(e) => c.setWhyPaper(e.target.value)} />
        <Select label={t('rules.why.action')} value={c.whyAction} onChange={(e) => c.setWhyAction(e.target.value)}>{(catalog.data?.actions ?? []).map((a: PayloadDto) => <option key={a.code} value={a.code}>{a.code}</option>)}</Select>
        <Button variant="secondary" disabled={!c.whyUser} onClick={() => c.askWhy.mutate()}>{t('rules.why.ask')}</Button>
      </div>
      {c.why && c.why.length > 0 && <div className="why">{c.why.map((row: WhyRow) => (
        <div className="why__answer" key={row.action}><div className="why__headline"><span dir="ltr" className="rule-code">{row.action}</span>{row.allowed ? <Badge tone="success">{t('rules.why.allowed')}</Badge> : <Badge tone="danger">{t('rules.why.refused')}</Badge>}</div></div>
      ))}</div>}
    </Card>
  );
}

export function RulesWhoCard({ c, users, who }: PayloadDto) {
  const { t } = useTranslation();
  const columns: Column<PersonAccessRow>[] = [
    { key: 'action', header: t('rules.column.action'), render: (r) => <span dir="ltr">{r.action}</span> },
    { key: 'answer', header: t('rules.who.answer'), render: (r) => r.allowed ? <Badge tone="success">{t('rules.who.allowed')}</Badge> : <Badge tone="neutral">{t('rules.who.refused')}</Badge> },
  ];
  return (
    <Card title={t('rules.who.title')}>
      <p className="rules__hint">{t('rules.who.intro')}</p>
      <Select label={t('rules.why.person')} value={c.whoUser} onChange={(e) => c.setWhoUser(e.target.value)}><option value="">{t('rules.choose')}</option>{(users.data?.items ?? []).map((u: PayloadDto) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select>
      {who.data && <><p className="rules__hint">{who.data.person.name}</p><Table columns={columns} rows={who.data.rows} rowKey={(r) => r.action} /></>}
    </Card>
  );
}
