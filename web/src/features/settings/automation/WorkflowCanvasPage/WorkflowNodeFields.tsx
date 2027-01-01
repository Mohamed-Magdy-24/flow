import { type MentionPerson, PersonMentionPicker } from '../../PersonMentionPicker';
import { type PayloadDto } from '../../../../shared/payload';
import { Input, Select, Textarea } from '../../../../design-system/components';
import { ACTIONS } from './workflowNodeCatalog';

export function WorkflowTriggerFields({ cfg, setConfig, conditionEditor, t }: PayloadDto) {
  return (
    <>
      <Select label={t('automation.canvas.triggerType')} required value={String(cfg.type ?? 'paper_submitted')} onChange={(e) => setConfig({ type: e.target.value })}>
        {['paper_created', 'paper_submitted', 'stage_approved', 'stage_returned', 'paper_status', 'deadline_passed', 'field_changed', 'webhook', 'schedule'].map((type) => <option key={type} value={type}>{t(`automation.triggerKind.${type}`)}</option>)}
      </Select>
      {cfg.type === 'paper_status' && <Input label={t('automation.canvas.statuses')} required hint={t('automation.canvas.statusesHint')} value={Array.isArray(cfg.statuses) ? (cfg.statuses as string[]).join(', ') : ''} onChange={(e) => setConfig({ statuses: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />}
      {cfg.type === 'field_changed' && <Select label={t('automation.canvas.field')} required value={String(cfg.field ?? '')} onChange={(e) => setConfig({ field: e.target.value })}><option value="">—</option></Select>}
      {cfg.type === 'schedule' && <Select label={t('automation.canvas.scheduleKind')} required value={String((cfg.schedule as PayloadDto)?.kind ?? 'every_minutes')} onChange={(e) => setConfig({ schedule: e.target.value === 'daily' ? { kind: 'daily', time: '08:00' } : { kind: 'every_minutes', minutes: 60 } })}><option value="every_minutes">{t('automation.canvas.everyMinutes')}</option><option value="daily">{t('automation.canvas.dailyAt')}</option></Select>}
      <p className="automation__hint">{t('automation.canvas.conditionOptional')}</p>
      {conditionEditor(cfg.condition, (next: unknown) => setConfig({ condition: next }))}
    </>
  );
}

export function WorkflowActionFields({ cfg, setConfig, types, people, roles, ar, fieldOptions, t }: PayloadDto) {
  return (
    <>
      <Select label={t('automation.canvas.actionType')} required value={String(cfg.action ?? 'create_paper')} onChange={(e) => setConfig({ action: e.target.value })}>{ACTIONS.map((action) => <option key={action} value={action}>{t(`automation.action.${action}`)}</option>)}</Select>
      {cfg.action === 'create_paper' && <>
        <Select label={t('automation.canvas.documentType')} required value={String(cfg.typeCode ?? '')} onChange={(e) => setConfig({ typeCode: e.target.value })}><option value="">—</option>{(types.data?.items ?? []).map((type: PayloadDto) => <option key={type.code} value={type.code}>{ar ? type.nameAr : type.nameEn}</option>)}</Select>
        <Input label={t('automation.canvas.summary')} optional hint={t('automation.canvas.templateHint')} value={String(cfg.summary ?? '')} onChange={(e) => setConfig({ summary: e.target.value })} />
        <Input label={t('automation.canvas.amount')} optional value={String(cfg.amount ?? '')} onChange={(e) => setConfig({ amount: e.target.value })} />
        <label className="automation__check"><input type="checkbox" checked={Boolean(cfg.submit)} onChange={(e) => setConfig({ submit: e.target.checked })} />{t('automation.canvas.submitIt')}</label>
      </>}
      {cfg.action === 'set_field' && <><Select label={t('automation.canvas.target')} optional value={String(cfg.target ?? 'trigger_paper')} onChange={(e) => setConfig({ target: e.target.value })}><option value="trigger_paper">{t('automation.canvas.triggerPaper')}</option><option value="created_paper">{t('automation.canvas.createdPaper')}</option></Select><Select label={t('automation.canvas.field')} value={String(cfg.field ?? '')} onChange={(e) => setConfig({ field: e.target.value })}><option value="">—</option>{['amount', 'summary', 'currency', ...fieldOptions].map((key) => <option key={key} value={key}>{key}</option>)}</Select><Input label={t('automation.canvas.value')} value={String(cfg.value ?? '')} onChange={(e) => setConfig({ value: e.target.value })} /></>}
      {cfg.action === 'assign_stage' && <><Select label={t('automation.canvas.target')} optional value={String(cfg.target ?? 'trigger_paper')} onChange={(e) => setConfig({ target: e.target.value })}><option value="trigger_paper">{t('automation.canvas.triggerPaper')}</option><option value="created_paper">{t('automation.canvas.createdPaper')}</option></Select><Select label={t('automation.canvas.role')} value={String(cfg.toRole ?? '')} onChange={(e) => setConfig({ toRole: e.target.value })}><option value="">—</option>{roles.map((role: string) => <option key={role} value={role}>{t(`roles.${role}`, { defaultValue: role })}</option>)}</Select></>}
      {cfg.action === 'decide' && <><Select label={t('automation.canvas.target')} optional value={String(cfg.target ?? 'trigger_paper')} onChange={(e) => setConfig({ target: e.target.value })}><option value="trigger_paper">{t('automation.canvas.triggerPaper')}</option><option value="created_paper">{t('automation.canvas.createdPaper')}</option></Select><Select label={t('automation.canvas.decision')} value={String(cfg.decision ?? 'approve')} onChange={(e) => setConfig({ decision: e.target.value })}><option value="approve">{t('automation.canvas.approve')}</option><option value="return">{t('automation.canvas.return')}</option></Select><Input label={t('automation.canvas.comment')} optional value={String(cfg.comment ?? '')} onChange={(e) => setConfig({ comment: e.target.value })} /></>}
      {cfg.action === 'webhook' && <><Input label={t('automation.canvas.url')} required value={String(cfg.url ?? '')} onChange={(e) => setConfig({ url: e.target.value })} /><Select label={t('automation.canvas.method')} required value={String(cfg.method ?? 'POST')} onChange={(e) => setConfig({ method: e.target.value })}><option value="POST">POST</option><option value="PUT">PUT</option><option value="PATCH">PATCH</option></Select><Textarea label={t('automation.canvas.body')} required value={String(cfg.body ?? '{}')} onChange={(e) => setConfig({ body: e.target.value })} /></>}
      {cfg.action === 'notify' && <><Select label={t('automation.canvas.audience')} value={String(cfg.audience ?? 'owner')} onChange={(e) => setConfig({ audience: e.target.value })}>{['owner', 'creator', 'step_holder', 'user', 'role'].map((audience) => <option key={audience} value={audience}>{t(`automation.audience.${audience}`)}</option>)}</Select>{cfg.audience === 'user' && <PersonMentionPicker label={t('canvas.ownerPerson')} people={people} value={typeof cfg.userId === 'string' ? cfg.userId : null} valueName={null} onSelect={(person: MentionPerson | null) => setConfig({ userId: person?.id ?? null })} />}<Input label={t('automation.canvas.subjectEn')} optional value={String(cfg.subjectEn ?? '')} onChange={(e) => setConfig({ subjectEn: e.target.value })} /><Input label={t('automation.canvas.subjectAr')} optional value={String(cfg.subjectAr ?? '')} onChange={(e) => setConfig({ subjectAr: e.target.value })} /><Textarea label={t('automation.canvas.bodyEn')} optional value={String(cfg.bodyEn ?? '')} onChange={(e) => setConfig({ bodyEn: e.target.value })} /><Textarea label={t('automation.canvas.bodyAr')} optional value={String(cfg.bodyAr ?? '')} onChange={(e) => setConfig({ bodyAr: e.target.value })} /></>}
      {cfg.action === 'start_workflow' && <Input label={t('automation.canvas.workflowId')} required value={String(cfg.workflowId ?? '')} onChange={(e) => setConfig({ workflowId: e.target.value })} />}
    </>
  );
}

export function WorkflowWaitFields({ cfg, setConfig, conditionEditor, t }: PayloadDto) {
  const kind = String(cfg.kind ?? 'duration');
  return <>
    <Select label={t('automation.canvas.waitKind')} value={kind} onChange={(e) => setConfig({ kind: e.target.value })}><option value="duration">{t('automation.canvas.waitDuration')}</option><option value="until">{t('automation.canvas.waitUntil')}</option><option value="condition">{t('automation.canvas.waitCondition')}</option></Select>
    {kind === 'until' && <Input label={t('automation.canvas.waitAt')} required value={String(cfg.at ?? '')} onChange={(e) => setConfig({ at: e.target.value })} />}
    {kind === 'duration' && <Input label={t('automation.canvas.waitSeconds')} required value={String(cfg.seconds ?? 0)} onChange={(e) => setConfig({ seconds: Number(e.target.value) || 0 })} />}
    {kind === 'condition' && <>
      {conditionEditor(cfg.condition, (next: unknown) => setConfig({ condition: next }))}
      <Input label={t('automation.canvas.waitPollSeconds')} optional value={String(cfg.pollSeconds ?? 30)} onChange={(e) => setConfig({ pollSeconds: Number(e.target.value) || 30 })} />
      <p className="automation__hint">{t('automation.canvas.waitConditionHint')}</p>
    </>}
  </>;
}

export function WorkflowApproveFields({ cfg, setConfig, people, t }: PayloadDto) {
  return <>
    <PersonMentionPicker label={t('automation.canvas.executor')} people={people} value={typeof cfg.executorUserId === 'string' ? cfg.executorUserId : null} valueName={null} onSelect={(person: MentionPerson | null) => setConfig({ executorUserId: person?.id ?? null })} />
    <p className="automation__hint">{t('automation.canvas.approveHint')}</p>
  </>;
}

export function WorkflowLoopFields({ cfg, setConfig, t }: PayloadDto) {
  return <><Input label={t('automation.canvas.loopItems')} required value={String(cfg.items ?? '')} onChange={(e) => setConfig({ items: e.target.value })} /><Input label={t('automation.canvas.loopMax')} required value={String(cfg.maxIterations ?? 10)} onChange={(e) => setConfig({ maxIterations: Number(e.target.value) || 1 })} /><p className="automation__hint">{t('automation.canvas.loopHint')}</p></>;
}
