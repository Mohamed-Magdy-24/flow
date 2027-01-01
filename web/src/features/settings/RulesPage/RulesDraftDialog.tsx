import { type PayloadDto } from '../../../shared/payload';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Input, Select } from '../../../design-system/components';
import { DateTimeField } from '../../../shared/DateTimeField';
import { ROLE_CODES, SUBJECT_KINDS, FACTS, OPS, NO_VALUE_OPS, RESOURCE_KINDS } from './ruleCatalog';
import { ruleRefusalRows } from './ruleRefusalRows';

export function RulesDraftDialog({ c, catalog, users, sites, departments, types, stages, ar }: PayloadDto) {
  const { t } = useTranslation();
  // A refused rule says which part it refused; the note and the priority carry their own sentence.
  const refusal = ruleRefusalRows(c.saveError ?? {}, (key: string, fallback: string) => t(key, { defaultValue: fallback }));
  if (!c.draft) return null;
  const draft = c.draft;
  const setDraft = c.setDraft;
  const setTerm = (index: number, patch: PayloadDto) => c.setCondition((x: PayloadDto) => ({ ...x, terms: x.terms.map((term: PayloadDto, i: number) => (i === index ? { ...term, ...patch } : term)) }));
  return (
    <Dialog title={c.editingId ? t('rules.edit') : t('rules.new')} onClose={() => { c.setDraft(null); c.setEditingId(null); }}
      actions={<><Button variant="ghost" onClick={() => { c.setDraft(null); c.setEditingId(null); }}>{t('common.cancel')}</Button><Button variant="primary" disabled={c.save.isPending} onClick={() => c.save.mutate()}>{t('common.save')}</Button></>}>
      <div className="rules__form">
        {refusal.filter((row) => row.path !== 'note' && row.path !== 'priority').length > 0 && (
          <ul role="alert" style={{ margin: 0, paddingInlineStart: 'var(--space-4)' }}>
            {refusal.filter((row) => row.path !== 'note' && row.path !== 'priority')
              .map((row) => <li key={row.path}>{t('rules.refusedPart', { field: row.label, reason: row.reason })}</li>)}
          </ul>
        )}
        <Select label={t('rules.field.subject')} required value={draft.subject.kind} onChange={(e) => setDraft({ ...draft, subject: { kind: e.target.value } })}>{SUBJECT_KINDS.map((k) => <option key={k} value={k}>{t(`rules.subject.${k}`)}</option>)}</Select>
        {draft.subject.kind === 'person' && <Select label={t('rules.field.person')} required value={draft.subject.userId ?? ''} onChange={(e) => setDraft({ ...draft, subject: { ...draft.subject, userId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(users.data?.items ?? []).map((u: PayloadDto) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</Select>}
        {draft.subject.kind === 'role' && <Select label={t('rules.field.role')} required value={draft.subject.roleCode ?? ''} onChange={(e) => setDraft({ ...draft, subject: { ...draft.subject, roleCode: e.target.value } })}><option value="">{t('rules.choose')}</option>{ROLE_CODES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>)}</Select>}
        {draft.subject.kind === 'factory' && <Select label={t('rules.field.factory')} required value={draft.subject.siteId ?? ''} onChange={(e) => setDraft({ ...draft, subject: { ...draft.subject, siteId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(sites.data?.items ?? []).map((s: PayloadDto) => <option key={s.id} value={s.id}>{ar ? s.nameAr : s.nameEn}</option>)}</Select>}
        {draft.subject.kind === 'department' && <Select label={t('rules.field.department')} required value={draft.subject.departmentId ?? ''} onChange={(e) => setDraft({ ...draft, subject: { ...draft.subject, departmentId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(departments.data?.items ?? []).map((d: PayloadDto) => <option key={d.id} value={d.id}>{ar ? d.nameAr : d.nameEn}</option>)}</Select>}
        <Select label={t('rules.field.action')} required value={draft.action} onChange={(e) => setDraft({ ...draft, action: e.target.value })}>{(catalog.data?.actions ?? []).map((a: PayloadDto) => <option key={a.code} value={a.code}>{a.code}</option>)}</Select>
        <Select label={t('rules.field.resource')} required value={draft.resource.kind} onChange={(e) => setDraft({ ...draft, resource: { kind: e.target.value } })}>{RESOURCE_KINDS.map((k) => <option key={k} value={k}>{t(`rules.resource.${k}`)}</option>)}</Select>
        {draft.resource.kind === 'factory' && <Select label={t('rules.field.factory')} required value={draft.resource.siteId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, siteId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(sites.data?.items ?? []).map((s: PayloadDto) => <option key={s.id} value={s.id}>{ar ? s.nameAr : s.nameEn}</option>)}</Select>}
        {draft.resource.kind === 'department' && <Select label={t('rules.field.department')} required value={draft.resource.departmentId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, departmentId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(departments.data?.items ?? []).map((d: PayloadDto) => <option key={d.id} value={d.id}>{ar ? d.nameAr : d.nameEn}</option>)}</Select>}
        {draft.resource.kind === 'step' && <Select label={t('rules.field.stage')} required value={draft.resource.stepId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, stepId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(stages.data?.items ?? []).map((st: PayloadDto) => <option key={st.id} value={st.id}>{`${st.typeCodes.join('/')} · ${st.stepNo}`}</option>)}</Select>}
        {draft.resource.kind === 'documentType' && <Select label={t('rules.field.type')} required value={draft.resource.documentTypeId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, documentTypeId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(types.data?.items ?? []).map((ty: PayloadDto) => <option key={ty.id} value={ty.id}>{ar ? ty.nameAr : ty.nameEn}</option>)}</Select>}
        {draft.resource.kind === 'field' && <Input label={t('rules.field.fieldName')} required value={draft.resource.name ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, name: e.target.value } })} />}
        {draft.resource.kind === 'paper' && <Input label={t('rules.field.paperId')} required value={draft.resource.paperId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, paperId: e.target.value } })} />}
        {draft.resource.kind === 'route' && <><Select label={t('rules.field.from')} required value={draft.resource.siteId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, siteId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(sites.data?.items ?? []).map((s: PayloadDto) => <option key={s.id} value={s.id}>{ar ? s.nameAr : s.nameEn}</option>)}</Select><Select label={t('rules.field.to')} required value={draft.resource.counterpartSiteId ?? ''} onChange={(e) => setDraft({ ...draft, resource: { ...draft.resource, counterpartSiteId: e.target.value } })}><option value="">{t('rules.choose')}</option>{(sites.data?.items ?? []).map((s: PayloadDto) => <option key={s.id} value={s.id}>{ar ? s.nameAr : s.nameEn}</option>)}</Select></>}
        <Select label={t('rules.field.effect')} required value={draft.effect} onChange={(e) => { const effect = e.target.value as 'allow' | 'deny'; setDraft({ ...draft, effect, hardDeny: effect === 'deny' }); }}><option value="allow">{t('rules.effect.allow')}</option><option value="deny">{t('rules.effect.deny')}</option></Select>
        <div className="rules__condition"><h4 className="rules__conditionTitle">{t('rules.condition.title')}</h4>{c.condition.terms.map((term: PayloadDto, index: number) => (
          <div className="rules__term" key={`term-${index}`}>
            <Select label={t('rules.condition.fact')} required value={term.fact} onChange={(e) => setTerm(index, { fact: e.target.value })}>{FACTS.map((f) => <option key={f} value={f}>{t(`rules.fact.${f}`)}</option>)}</Select>
            <Select label={t('rules.condition.op')} required value={term.op} onChange={(e) => setTerm(index, { op: e.target.value })}>{OPS.map((o) => <option key={o} value={o}>{t(`rules.op.${o}`)}</option>)}</Select>
            {NO_VALUE_OPS.has(term.op) ? null : <Input label={t('rules.condition.value')} required value={term.value} onChange={(e) => setTerm(index, { value: e.target.value })} />}
            <Button variant="ghost" onClick={() => c.setCondition({ ...c.condition, terms: c.condition.terms.filter((_: PayloadDto, i: number) => i !== index) })}>{t('rules.condition.remove')}</Button>
          </div>
        ))}<Button variant="secondary" onClick={() => c.setCondition({ ...c.condition, terms: [...c.condition.terms, { fact: 'paper.amount', op: 'gt', value: '' }] })}>{t('rules.condition.add')}</Button></div>
        <DateTimeField label={t('rules.field.expiry')} optional value={draft.expiresAt ?? ''} onChange={(iso) => setDraft({ ...draft, expiresAt: iso })} />
        <Input label={t('rules.field.priority')} optional type="number" value={String(draft.priority ?? 0)} error={c.saveError?.priority} onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })} />
        <Input label={t('rules.field.note')} optional value={draft.note ?? ''} error={c.saveError?.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
      </div>
    </Dialog>
  );
}
