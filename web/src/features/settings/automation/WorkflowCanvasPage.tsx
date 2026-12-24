import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Input, QueryError, Select, SkeletonRows, Textarea, useToast } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api, ApiError } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { AutomationDefinition, AutomationDefinitionEdge, AutomationDefinitionNode, DocumentType } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import { CanvasBoard, type Board, type BoardNode } from '../CanvasBoard';
import { PersonMentionPicker } from '../PersonMentionPicker';
import '../CyclesPage.css';
import { AutomationTabs } from './AutomationTabs';
import './automation.css';

const KINDS = ['trigger', 'condition', 'action', 'wait', 'loop', 'end'] as const;
const SIDES: Record<string, readonly string[]> = { condition: ['true', 'false'], loop: ['body', 'done'] };
const ACTIONS = ['create_paper', 'set_field', 'assign_stage', 'decide', 'webhook', 'notify', 'start_workflow'] as const;
const PAPER_COLUMNS = ['paper.number', 'paper.amount', 'paper.currency', 'paper.status', 'paper.step', 'paper.typeCode', 'paper.summary'];
const COMPARISONS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'in', 'empty', 'notEmpty'] as const;

interface Issue {
  code: string;
  nodeId?: string;
  detail?: string;
}

/**
 * One automation on the canvas. The board is the same board the approval cycle is drawn on: the same
 * cards, the same connectors, the same direction of travel. What differs is what a card can be, and
 * that is configuration the person sets here, with no code and nothing about this installation
 * written into the page.
 */
export function WorkflowCanvasPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation();
  const { can, profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const ar = i18n.language === 'ar';
  const allowed = can('admin.automations');

  const detail = useQuery({ queryKey: ['automation-workflow', id], queryFn: () => queries.automationWorkflow(id), enabled: allowed && id !== '' });
  const types = useQuery({ queryKey: ['types'], queryFn: queries.types, enabled: allowed });
  const directory = useQuery({
    queryKey: ['directory'],
    queryFn: () => api<{ items: { id: string; fullName: string }[] }>('/directory'),
    enabled: allowed,
  });
  const people = directory.data?.items ?? [];
  const roles = profile?.catalog?.roles ?? [];
  const [board, setBoard] = useState<Board>({ nodes: [], edges: [] });
  const [labels, setLabels] = useState<Record<string, { en: string; ar: string }>>({});
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loaded, setLoaded] = useState(false);

  const published = detail.data?.current ?? null;
  const draft = detail.data?.draft ?? null;
  // "Live on version N" is a claim that a run would find something there: a version with no cards in
  // it is not live, whatever the record says, and the header must not promise it.
  const live = published && published.definition && published.definition.nodes.length > 0 ? published : null;
  const source = draft ?? published;

  // The canvas opens on the draft when there is one, so a half-built change is what the person
  // continues, and on the published version otherwise.
  useEffect(() => {
    if (loaded || !detail.data) return;
    const definition = source?.definition;
    if (!definition) {
      setBoard({ nodes: [], edges: [] });
      setLoaded(true);
      return;
    }
    const nextLabels: Record<string, { en: string; ar: string }> = {};
    for (const node of definition.nodes) nextLabels[node.id] = { en: node.labelEn, ar: node.labelAr };
    setLabels(nextLabels);
    setBoard({
      nodes: definition.nodes.map((node) => ({
        id: node.id,
        kind: node.kind,
        label: node.labelEn,
        icon: node.kind,
        posX: node.x,
        posY: node.y,
        ownerKind: 'none',
        ownerUserId: null,
        ownerRole: null,
        stepNo: null,
        config: node.config,
        condition: null,
      })),
      edges: definition.edges.map((edge) => ({ from: edge.from, to: edge.to, branch: edge.when ?? null })),
    });
    setLoaded(true);
  }, [detail.data, loaded, source]);

  const toDefinition = (): AutomationDefinition => ({
    version: 1,
    nodes: board.nodes.map<AutomationDefinitionNode>((node) => ({
      id: node.id,
      kind: node.kind as AutomationDefinitionNode['kind'],
      labelEn: labels[node.id]?.en ?? node.label,
      labelAr: labels[node.id]?.ar ?? node.label,
      x: node.posX,
      y: node.posY,
      config: node.config,
    })),
    edges: board.edges.map<AutomationDefinitionEdge>((edge) => ({ from: edge.from, to: edge.to, when: (edge.branch ?? null) as AutomationDefinitionEdge['when'] })),
  });

  // A refusal from the server carries one field per issue, keyed by its place in the list and valued
  // `code@nodeId`, so a save and a publish light up the same cards.
  const applyIssues = (e: unknown) => {
    if (e instanceof ApiError && e.fields) {
      const parsed = Object.entries(e.fields)
        .filter(([key]) => key.startsWith('definition.'))
        .map(([, value]) => {
          const [code = 'definition_invalid', nodeId] = value.split('@');
          return { code, ...(nodeId ? { nodeId } : {}) };
        });
      if (parsed.length > 0) setIssues(parsed);
    }
  };

  const save = useMutation({
    mutationFn: () => queries.saveAutomationDefinition(id, toDefinition()),
    onSuccess: async (result) => {
      setIssues(result.issues);
      toast(result.issues.length === 0 ? 'success' : 'error', result.issues.length === 0 ? t('canvas.saved') : t('automation.canvas.refusedCount', { count: result.issues.length }));
      await queryClient.invalidateQueries({ queryKey: ['automation-workflow', id] });
    },
    onError: (e) => {
      // A refused save names the cards it refused, the same way publish does, so the board shows where.
      applyIssues(e);
      toast('error', apiError(e));
    },
  });

  const publish = useMutation({
    mutationFn: async () => {
      const saved = await queries.saveAutomationDefinition(id, toDefinition());
      return queries.publishAutomationWorkflow(id, saved.versionId);
    },
    onSuccess: async (result) => {
      setIssues([]);
      toast('success', t('automation.canvas.publishedVersion', { version: result.versionNo }));
      await queryClient.invalidateQueries({ queryKey: ['automation-workflow', id] });
      await queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
    },
    onError: (e) => {
      // A refusal names the card it belongs to, so the list and the card note say the same thing.
      applyIssues(e);
      toast('error', apiError(e));
    },
  });

  const fieldOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const type of types.data?.items ?? []) for (const field of type.formSchema.fields) keys.add(field.key);
    return [...keys];
  }, [types.data]);

  const labelOfField = (type: DocumentType, key: string): string => {
    const field = type.formSchema.fields.find((f) => f.key === key);
    if (!field) return key;
    const custom = field as unknown as { labelEn?: string; labelAr?: string };
    return (ar ? custom.labelAr : custom.labelEn) ?? t(field.labelKey ?? key, { defaultValue: key });
  };

  const updateNode = (node: BoardNode, patch: Partial<BoardNode>) => setBoard((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === node.id ? { ...n, ...patch } : n)) }));
  const config = (node: BoardNode): Record<string, unknown> => node.config;
  const setConfig = (node: BoardNode, patch: Record<string, unknown>) => updateNode(node, { config: { ...node.config, ...patch } });

  const inspector = (node: BoardNode) => {
    const cfg = config(node);
    const label = labels[node.id] ?? { en: node.label, ar: node.label };
    const setLabel = (patch: Partial<{ en: string; ar: string }>) => setLabels((l) => ({ ...l, [node.id]: { ...label, ...patch } }));

    const conditionEditor = (value: unknown, onChange: (next: unknown) => void) => {
      const leaf = (value ?? { field: PAPER_COLUMNS[0]!, cmp: 'eq', value: '' }) as { field: string; cmp: string; value?: string };
      return (
        <>
          <Select label={t('canvas.conditionField')} value={leaf.field} onChange={(e) => onChange({ ...leaf, field: e.target.value })}>
            {PAPER_COLUMNS.map((column) => (
              <option key={column} value={column}>
                {t(`automation.field.${column}`, { defaultValue: column })}
              </option>
            ))}
            {fieldOptions.map((key) => (
              <option key={key} value={`paper.field.${key}`}>
                {t('automation.field.ownField', { name: key })}
              </option>
            ))}
          </Select>
          <Select label={t('canvas.conditionOp')} value={leaf.cmp} onChange={(e) => onChange({ ...leaf, cmp: e.target.value })}>
            {COMPARISONS.map((cmp) => (
              <option key={cmp} value={cmp}>
                {t(`automation.compare.${cmp}`)}
              </option>
            ))}
          </Select>
          {leaf.cmp !== 'empty' && leaf.cmp !== 'notEmpty' ? (
            <Input label={t('canvas.conditionValue')} value={leaf.value ?? ''} onChange={(e) => onChange({ ...leaf, value: e.target.value })} />
          ) : null}
        </>
      );
    };

    return (
      <div className="automation__inspector">
        <Input label={t('automation.canvas.labelEn')} value={label.en} onChange={(e) => setLabel({ en: e.target.value })} />
        <Input label={t('automation.canvas.labelAr')} value={label.ar} onChange={(e) => setLabel({ ar: e.target.value })} />
        <p className="automation__hint">{t(`automation.canvas.kindHint.${node.kind}`)}</p>

        {node.kind === 'trigger' ? (
          <>
            <Select label={t('automation.canvas.triggerType')} value={String(cfg.type ?? 'paper_submitted')} onChange={(e) => setConfig(node, { type: e.target.value })}>
              {['paper_created', 'paper_submitted', 'stage_approved', 'stage_returned', 'paper_status', 'deadline_passed', 'field_changed', 'webhook', 'schedule'].map((type) => (
                <option key={type} value={type}>
                  {t(`automation.triggerKind.${type}`)}
                </option>
              ))}
            </Select>
            {cfg.type === 'paper_status' ? (
              <Input
                label={t('automation.canvas.statuses')}
                hint={t('automation.canvas.statusesHint')}
                value={Array.isArray(cfg.statuses) ? (cfg.statuses as string[]).join(', ') : ''}
                onChange={(e) => setConfig(node, { statuses: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
              />
            ) : null}
            {cfg.type === 'field_changed' ? (
              <Select label={t('automation.canvas.field')} value={String(cfg.field ?? '')} onChange={(e) => setConfig(node, { field: e.target.value })}>
                <option value="">—</option>
                {fieldOptions.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </Select>
            ) : null}
            {cfg.type === 'schedule' ? (
              <>
                <Select
                  label={t('automation.canvas.scheduleKind')}
                  value={String((cfg.schedule as { kind?: string } | undefined)?.kind ?? 'every_minutes')}
                  onChange={(e) => setConfig(node, { schedule: e.target.value === 'daily' ? { kind: 'daily', time: '08:00' } : { kind: 'every_minutes', minutes: 60 } })}
                >
                  <option value="every_minutes">{t('automation.canvas.everyMinutes')}</option>
                  <option value="daily">{t('automation.canvas.dailyAt')}</option>
                </Select>
                {(cfg.schedule as { kind?: string } | undefined)?.kind === 'daily' ? (
                  <Input
                    label={t('automation.canvas.time')}
                    value={String((cfg.schedule as { time?: string }).time ?? '08:00')}
                    onChange={(e) => setConfig(node, { schedule: { kind: 'daily', time: e.target.value } })}
                  />
                ) : (
                  <Input
                    label={t('automation.canvas.minutes')}
                    value={String((cfg.schedule as { minutes?: number } | undefined)?.minutes ?? 60)}
                    onChange={(e) => setConfig(node, { schedule: { kind: 'every_minutes', minutes: Number(e.target.value) || 60 } })}
                  />
                )}
              </>
            ) : null}
            <p className="automation__hint">{t('automation.canvas.conditionOptional')}</p>
            {conditionEditor(cfg.condition, (next) => setConfig(node, { condition: next }))}
          </>
        ) : null}

        {node.kind === 'condition' ? conditionEditor(cfg.condition, (next) => setConfig(node, { condition: next })) : null}

        {node.kind === 'action' ? (
          <>
            <Select label={t('automation.canvas.actionType')} value={String(cfg.action ?? 'create_paper')} onChange={(e) => setConfig(node, { action: e.target.value })}>
              {ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {t(`automation.action.${action}`)}
                </option>
              ))}
            </Select>
            {cfg.action === 'create_paper' ? (
              <>
                <Select label={t('automation.canvas.documentType')} value={String(cfg.typeCode ?? '')} onChange={(e) => setConfig(node, { typeCode: e.target.value })}>
                  <option value="">—</option>
                  {(types.data?.items ?? []).map((type) => (
                    <option key={type.code} value={type.code}>
                      {ar ? type.nameAr : type.nameEn}
                    </option>
                  ))}
                </Select>
                <Input label={t('automation.canvas.summary')} hint={t('automation.canvas.templateHint')} value={String(cfg.summary ?? '')} onChange={(e) => setConfig(node, { summary: e.target.value })} />
                <Input label={t('automation.canvas.amount')} value={String(cfg.amount ?? '')} onChange={(e) => setConfig(node, { amount: e.target.value })} />
                <label className="automation__check">
                  <input type="checkbox" checked={Boolean(cfg.submit)} onChange={(e) => setConfig(node, { submit: e.target.checked })} />
                  {t('automation.canvas.submitIt')}
                </label>
                <p className="automation__hint">{t('automation.canvas.valuesHint')}</p>
                {(() => {
                  const type = (types.data?.items ?? []).find((x) => x.code === String(cfg.typeCode ?? ''));
                  if (!type) return null;
                  const values = (cfg.values ?? {}) as Record<string, string>;
                  return type.formSchema.fields.map((field) => (
                    <Input
                      key={field.key}
                      label={labelOfField(type, field.key)}
                      value={values[field.key] ?? ''}
                      onChange={(e) => setConfig(node, { values: { ...values, [field.key]: e.target.value } })}
                    />
                  ));
                })()}
              </>
            ) : null}
            {cfg.action === 'set_field' ? (
              <>
                <Select label={t('automation.canvas.target')} value={String(cfg.target ?? 'trigger_paper')} onChange={(e) => setConfig(node, { target: e.target.value })}>
                  <option value="trigger_paper">{t('automation.canvas.triggerPaper')}</option>
                  <option value="created_paper">{t('automation.canvas.createdPaper')}</option>
                </Select>
                <Select label={t('automation.canvas.field')} value={String(cfg.field ?? '')} onChange={(e) => setConfig(node, { field: e.target.value })}>
                  <option value="">—</option>
                  {['amount', 'summary', 'currency', ...fieldOptions].map((key) => (
                    <option key={key} value={key}>
                      {key}
                    </option>
                  ))}
                </Select>
                <Input label={t('automation.canvas.value')} hint={t('automation.canvas.templateHint')} value={String(cfg.value ?? '')} onChange={(e) => setConfig(node, { value: e.target.value })} />
              </>
            ) : null}
            {cfg.action === 'assign_stage' ? (
              <>
                <Select label={t('automation.canvas.target')} value={String(cfg.target ?? 'trigger_paper')} onChange={(e) => setConfig(node, { target: e.target.value })}>
                  <option value="trigger_paper">{t('automation.canvas.triggerPaper')}</option>
                  <option value="created_paper">{t('automation.canvas.createdPaper')}</option>
                </Select>
                <Select label={t('automation.canvas.role')} value={String(cfg.toRole ?? '')} onChange={(e) => setConfig(node, { toRole: e.target.value })}>
                  <option value="">—</option>
                  {typeof cfg.toRole === 'string' && cfg.toRole !== '' && !roles.includes(cfg.toRole) && (
                    <option value={cfg.toRole}>{cfg.toRole}</option>
                  )}
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {t(`roles.${role}`, { defaultValue: role })}
                    </option>
                  ))}
                </Select>
              </>
            ) : null}
            {cfg.action === 'decide' ? (
              <>
                <Select label={t('automation.canvas.target')} value={String(cfg.target ?? 'trigger_paper')} onChange={(e) => setConfig(node, { target: e.target.value })}>
                  <option value="trigger_paper">{t('automation.canvas.triggerPaper')}</option>
                  <option value="created_paper">{t('automation.canvas.createdPaper')}</option>
                </Select>
                <Select label={t('automation.canvas.decision')} value={String(cfg.decision ?? 'approve')} onChange={(e) => setConfig(node, { decision: e.target.value })}>
                  <option value="approve">{t('automation.canvas.approve')}</option>
                  <option value="return">{t('automation.canvas.return')}</option>
                </Select>
                <Input label={t('automation.canvas.comment')} value={String(cfg.comment ?? '')} onChange={(e) => setConfig(node, { comment: e.target.value })} />
                <p className="automation__hint">{t('automation.canvas.decideHint')}</p>
              </>
            ) : null}
            {cfg.action === 'webhook' ? (
              <>
                <Input label={t('automation.canvas.url')} value={String(cfg.url ?? '')} onChange={(e) => setConfig(node, { url: e.target.value })} />
                <Select label={t('automation.canvas.method')} value={String(cfg.method ?? 'POST')} onChange={(e) => setConfig(node, { method: e.target.value })}>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="PATCH">PATCH</option>
                </Select>
                <Input label={t('automation.canvas.timeout')} value={String(cfg.timeoutMs ?? '')} onChange={(e) => setConfig(node, { timeoutMs: e.target.value === '' ? undefined : Number(e.target.value) })} />
                <Textarea label={t('automation.canvas.body')} value={String(cfg.body ?? '{}')} onChange={(e) => setConfig(node, { body: e.target.value })} />
              </>
            ) : null}
            {cfg.action === 'notify' ? (
              <>
                <Select label={t('automation.canvas.audience')} value={String(cfg.audience ?? 'owner')} onChange={(e) => setConfig(node, { audience: e.target.value })}>
                  {['owner', 'creator', 'step_holder', 'user', 'role'].map((audience) => (
                    <option key={audience} value={audience}>
                      {t(`automation.audience.${audience}`)}
                    </option>
                  ))}
                </Select>
                {cfg.audience === 'user' ? (
                  <PersonMentionPicker
                    label={t('canvas.ownerPerson')}
                    people={people}
                    value={typeof cfg.userId === 'string' ? cfg.userId : null}
                    valueName={people.find((person) => person.id === cfg.userId)?.fullName ?? null}
                    onSelect={(person) => setConfig(node, { userId: person?.id ?? null })}
                  />
                ) : null}
                {cfg.audience === 'role' ? (
                  <Select label={t('canvas.ownerRole')} value={String(cfg.role ?? '')} onChange={(e) => setConfig(node, { role: e.target.value || null })}>
                    <option value="">—</option>
                    {typeof cfg.role === 'string' && cfg.role !== '' && !roles.includes(cfg.role) && (
                      <option value={cfg.role}>{cfg.role}</option>
                    )}
                    {roles.map((role) => (
                      <option key={role} value={role}>
                        {t(`roles.${role}`, { defaultValue: role })}
                      </option>
                    ))}
                  </Select>
                ) : null}
                <Input label={t('automation.canvas.subjectEn')} value={String(cfg.subjectEn ?? '')} onChange={(e) => setConfig(node, { subjectEn: e.target.value })} />
                <Input label={t('automation.canvas.subjectAr')} value={String(cfg.subjectAr ?? '')} onChange={(e) => setConfig(node, { subjectAr: e.target.value })} />
                <Textarea label={t('automation.canvas.bodyEn')} value={String(cfg.bodyEn ?? '')} onChange={(e) => setConfig(node, { bodyEn: e.target.value })} />
                <Textarea label={t('automation.canvas.bodyAr')} value={String(cfg.bodyAr ?? '')} onChange={(e) => setConfig(node, { bodyAr: e.target.value })} />
              </>
            ) : null}
            {cfg.action === 'start_workflow' ? (
              <Input label={t('automation.canvas.workflowId')} hint={t('automation.canvas.workflowIdHint')} value={String(cfg.workflowId ?? '')} onChange={(e) => setConfig(node, { workflowId: e.target.value })} />
            ) : null}
          </>
        ) : null}

        {node.kind === 'wait' ? (
          <>
            <Select label={t('automation.canvas.waitKind')} value={String(cfg.kind ?? 'duration')} onChange={(e) => setConfig(node, { kind: e.target.value })}>
              <option value="duration">{t('automation.canvas.waitDuration')}</option>
              <option value="until">{t('automation.canvas.waitUntil')}</option>
            </Select>
            {cfg.kind === 'until' ? (
              <Input label={t('automation.canvas.waitAt')} hint={t('automation.canvas.templateHint')} value={String(cfg.at ?? '')} onChange={(e) => setConfig(node, { at: e.target.value })} />
            ) : (
              <Input label={t('automation.canvas.waitSeconds')} value={String(cfg.seconds ?? 0)} onChange={(e) => setConfig(node, { seconds: Number(e.target.value) || 0 })} />
            )}
          </>
        ) : null}

        {node.kind === 'loop' ? (
          <>
            <Input label={t('automation.canvas.loopItems')} hint={t('automation.canvas.loopItemsHint')} value={String(cfg.items ?? '')} onChange={(e) => setConfig(node, { items: e.target.value })} />
            <Input label={t('automation.canvas.loopMax')} value={String(cfg.maxIterations ?? 10)} onChange={(e) => setConfig(node, { maxIterations: Number(e.target.value) || 1 })} />
            <p className="automation__hint">{t('automation.canvas.loopHint')}</p>
          </>
        ) : null}
      </div>
    );
  };

  if (!allowed) return <EmptyState title={t('settings.noAccess')} />;
  if (detail.isLoading || !loaded) return <SkeletonRows label={t('common.loading')} rows={6} />;
  if (detail.isError || !detail.data) return <QueryError onRetry={() => { void detail.refetch(); }} />;

  const issueFor = (nodeId: string) => issues.find((issue) => issue.nodeId === nodeId);
  const name = ar ? detail.data.nameAr : detail.data.nameEn;

  return (
    <>
      <PageHeader title={name} subtitle={t('automation.canvas.subtitle')} />
      <AutomationTabs active="workflows" />

      <div className="automation__canvasHead">
        <Badge tone={detail.data.status === 'live' ? 'success' : detail.data.status === 'paused' ? 'warning' : 'neutral'}>{t(`automation.workflows.state.${detail.data.status}`)}</Badge>
        <span className="automation__hint">
          {live ? t('automation.canvas.onVersion', { version: live.versionNo }) : t('automation.canvas.neverPublished')}
          {draft ? ` · ${t('automation.canvas.draftOpen', { version: draft.versionNo })}` : ''}
        </span>
        <span className="automation__grow" />
        <Button variant="secondary" onClick={() => save.mutate()} disabled={save.isPending}>
          {t('automation.canvas.saveDraft')}
        </Button>
        <Button onClick={() => publish.mutate()} disabled={publish.isPending}>
          {t('automation.canvas.publish')}
        </Button>
        <Button variant="ghost" onClick={() => navigate('/settings/automation/workflows')}>
          {t('common.back')}
        </Button>
      </div>

      {issues.length > 0 ? (
        <Card title={t('automation.canvas.refusals')}>
          <ul className="automation__issues">
            {issues.map((issue, index) => (
              <li key={`${issue.code}-${index}`}>
                <strong>{issue.nodeId ? labels[issue.nodeId]?.[ar ? 'ar' : 'en'] ?? issue.nodeId : t('automation.canvas.wholeWorkflow')}</strong>
                {': '}
                {t(`errors.detail.${issue.code}`, { defaultValue: issue.code })}
                {issue.detail ? <span className="automation__hint"> ({issue.detail})</span> : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="automation__canvas">
      <CanvasBoard
        board={board}
        kinds={[...KINDS]}
        sideKinds={SIDES}
        onChange={setBoard}
        inspector={inspector}
        kindLabel={(kind) => t(`automation.canvas.kind.${kind}`)}
        labelOf={(node) => labels[node.id]?.[ar ? 'ar' : 'en'] || t(`automation.canvas.kind.${node.kind}`)}
        ownerLabel={(node) => {
          if (node.kind !== 'action' || node.config.action !== 'notify') return null;
          if (node.config.audience === 'user') {
            const person = people.find((candidate) => candidate.id === node.config.userId);
            return person ? `@${person.fullName}` : null;
          }
          if (node.config.audience === 'role' && typeof node.config.role === 'string' && node.config.role) {
            return t(`roles.${node.config.role}`, { defaultValue: node.config.role });
          }
          return null;
        }}
        nodeNote={(node) => (issueFor(node.id) ? t('automation.canvas.needsAttention') : null)}
        onRefuse={(message) => toast('error', message)}
      />
      </div>
    </>
  );
}
