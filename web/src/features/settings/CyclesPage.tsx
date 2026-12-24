import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Card, IconButton, Input, QueryError, Select, SkeletonRows, useToast } from '../../design-system/components';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../layout/PageHeader';
import { api } from '../../shared/api/client';
import { queries } from '../../shared/api/queries';
import type { Canvas, CanvasNode, CycleCanvas } from '../../shared/api/types';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { CanvasBoard, type Board } from './CanvasBoard';
import { PersonMentionPicker } from './PersonMentionPicker';
import { TypeMentionPicker } from './TypeMentionPicker';
import './CyclesPage.css';

const KINDS = ['trigger', 'approval', 'subflow', 'action'];

const resolverFor = (role: string): string =>
  role === 'dept_manager' ? 'creator_department_manager' : role === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role';

const toBoard = (canvas: Canvas): Board => ({ nodes: canvas.nodes, edges: canvas.edges });

/** The papers a node produces, as configured on the node by the GM and CFO. */
const spawnsOf = (node: { config: Record<string, unknown> }): { typeCode: string; required: boolean }[] => {
  const raw = (node.config.spawns as { typeCode?: string; required?: boolean }[] | undefined) ?? [];
  return raw.map((s) => ({ typeCode: s.typeCode ?? '', required: s.required !== false }));
};

/**
 * The approval cycles as pictures. Each cycle is the paper's route through people: a trigger, the
 * approval nodes the edges walk in order, and any action after them. Saving writes the canvas and the
 * engine's steps together, so what the CFO sees is what the paper does.
 */
export function CyclesPage() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ['cycles'], queryFn: () => api<{ items: CycleCanvas[] }>('/admin/cycles') });
  // The person who wires automation is not the person who raises the papers, so the spawn list is
  // every document type in the company, never only the types this account may create.
  const types = useQuery({ queryKey: ['admin-doc-types'], queryFn: queries.adminDocTypes });
  const [activeId, setActiveId] = useState<string | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [dirty, setDirty] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);

  const cycles = list.data?.items ?? [];
  const active = cycles.find((c) => c.id === activeId) ?? cycles[0];

  // The board is edited locally; it only reloads when another cycle is opened, so a background
  // refetch never throws away unsaved drags.
  useEffect(() => {
    if (!active || active.id === loadedId) return;
    setBoard(toBoard(active));
    setDirty(false);
    setLoadedId(active.id);
  }, [active, loadedId]);

  const roles = profile?.catalog?.roles ?? [];
  const directory = useQuery({ queryKey: ['directory'], queryFn: () => api<{ items: { id: string; fullName: string }[] }>('/directory') });
  const people = directory.data?.items ?? [];
  const roleName = (r: string) => t(`roles.${r}`, { defaultValue: r });
  const kindLabel = (kind: string) => t(`canvas.kind.${kind}`, { defaultValue: kind });
  // A seeded cycle has a translated name; a cycle the CFO adds later shows the name they typed.
  const cycleName = (c: { code: string; name: string; nameEn?: string; nameAr?: string }) =>
    (i18n.language === 'ar' ? c.nameAr ?? c.nameEn : c.nameEn ?? c.nameAr) ?? t(`workflows.${c.code}`, { defaultValue: c.name });
  // A seeded node carries an i18n key as its label; a node the CFO named carries their own words.
  const labelOf = (node: { label: string; ownerRole: string | null }) =>
    node.ownerRole && node.label === node.ownerRole ? roleName(node.ownerRole) : t(node.label, { defaultValue: node.label });

  const save = useMutation({
    mutationFn: () => api<Canvas>(`/admin/cycles/${active!.id}`, { method: 'PUT', body: { nodes: board!.nodes, edges: board!.edges } }),
    onSuccess: async (saved) => {
      toast('success', t('canvas.saved'));
      setBoard(toBoard(saved));
      setDirty(false);
      await queryClient.invalidateQueries({ queryKey: ['cycles'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-doc-types'] });
    },
    onError: (e) => toast('error', apiError(e)),
  });

  if (list.isError) return <QueryError onRetry={() => { void list.refetch(); }} />;
  if (list.isLoading || !board || !active) return <SkeletonRows label={t('common.loading')} rows={6} />;

  /** Points one side of a node's branch at a card, or removes that side when nothing is chosen. */
  const setBranchTarget = (nodeId: string, branch: 'true' | 'false', to: string | null) => {
    setBoard((current) => {
      if (!current) return current;
      const others = current.edges.filter((e) => !(e.from === nodeId && e.branch === branch));
      const kept = others.filter((e) => !(to && e.from === nodeId && e.to === to));
      return { nodes: current.nodes, edges: to ? [...kept, { from: nodeId, to, branch }] : kept };
    });
    setDirty(true);
  };
  const conditionOf = (node: CanvasNode): { field: string; op: string; value: string } | null => {
    const c = node.condition as { field?: unknown; op?: unknown; value?: unknown } | null;
    if (!c || typeof c.field !== 'string') return null;
    return { field: c.field, op: typeof c.op === 'string' ? c.op : 'gt', value: typeof c.value === 'string' ? c.value : '' };
  };

  const nodeUpdate = (id: string, patch: Partial<CanvasNode>) => {
    setBoard((current) => (current ? { nodes: current.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)), edges: current.edges } : current));
    setDirty(true);
  };

  return (
    <>
      <PageHeader
        title={active ? cycleName(active) : t('canvas.cyclesTitle')}
        subtitle={t('canvas.cyclesSubtitle')}
        actions={
          <Button variant="primary" loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
            {dirty ? t('canvas.save') : t('canvas.savedShort')}
          </Button>
        }
      />
      <div className="cycles">
        <Card className="cycles__list">
          <p className="cycles__listLabel">{t('canvas.cycles')}</p>
          <ul>
            {cycles.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className={`cycles__item${c.id === active.id ? ' is-active' : ''}`}
                  onClick={() => {
                    if (dirty && !window.confirm(t('canvas.discard'))) return;
                    setActiveId(c.id);
                  }}
                >
                  <span className="cycles__name">{cycleName(c)}</span>
                  <span className="cycles__chip">{c.code}</span>
                  {(c as { inUse?: boolean }).inUse === false && <span className="cycles__chip cycles__chip--old">{t('canvas.superseded')}</span>}
                  <span className="cycles__count">{t('canvas.stageCount', { count: c.stepCount })}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <div className="cycles__board">
          <CanvasBoard
            onRefuse={(message) => toast('error', message)}
            board={board}
            kinds={KINDS}
            kindLabel={kindLabel}
            ownerLabel={(node) => {
              if (node.kind === 'subflow') {
                const code = node.config.subflowTypeCode as string | undefined;
                const type = (types.data?.items ?? []).find((ty) => ty.code === code);
                return code ? `@${type ? (i18n.language === 'ar' ? type.nameAr : type.nameEn) : code}` : null;
              }
              return node.ownerName ? `@${node.ownerName}` : node.ownerRole ? roleName(node.ownerRole) : null;
            }}
            labelOf={labelOf}
            nodeNote={(node) => (node.stepNo ? t('canvas.stageNo', { n: node.stepNo }) : null)}
            onChange={(next) => {
              setBoard(next);
              setDirty(true);
            }}
            inspector={(node) => (
              <div className="cboard__fields">
                {node.kind === 'approval' && (
                  // The node describes the route; who may print is an entitlement of a person, so the node
                  // points at the screen that decides it instead of pretending to own it.
                  <p className="cboard__hint">
                    {t('canvas.whoPrints')} · <Link to="/settings/paper-permissions">{t('canvas.whoPrintsHint')}</Link>
                  </p>
                )}
                <Input label={t('canvas.label')} value={labelOf(node)} maxLength={80} onChange={(e) => nodeUpdate(node.id, { label: e.target.value })} />
                {node.kind === 'subflow' && (
                  <>
                    <TypeMentionPicker
                      label={t('canvas.subflowType')}
                      types={(types.data?.items ?? [])
                        .filter((ty) => ty.enabled !== false && ty.code !== active.docTypeCode)
                        .map((ty) => ({ code: ty.code, name: i18n.language === 'ar' ? ty.nameAr : ty.nameEn }))}
                      value={(node.config.subflowTypeCode as string | undefined) ?? null}
                      onSelect={(type) =>
                        nodeUpdate(node.id, {
                          ownerKind: 'none',
                          ownerUserId: null,
                          ownerName: null,
                          ownerRole: null,
                          condition: null,
                          config: { ...node.config, subflowTypeCode: type?.code ?? null },
                          ...(type ? { label: type.name } : {}),
                        })
                      }
                    />
                    <p className="cboard__hint">{t('canvas.subflowHint')}</p>
                    {(['true', 'false'] as const).map((branch) => (
                      <Select
                        key={branch}
                        label={t(`canvas.subflowBranch.${branch}`)}
                        value={board.edges.find((e) => e.from === node.id && e.branch === branch)?.to ?? ''}
                        onChange={(e) => setBranchTarget(node.id, branch, e.target.value || null)}
                      >
                        <option value="">{t('canvas.branchNone')}</option>
                        {board.nodes
                          .filter((n) => n.id !== node.id)
                          .map((n) => (
                            <option key={n.id} value={n.id}>{labelOf(n)}</option>
                          ))}
                      </Select>
                    ))}
                  </>
                )}
                {node.kind !== 'trigger' && node.kind !== 'subflow' && (
                  <>
                    <Select
                      label={t('canvas.ownerKind')}
                      value={node.ownerKind === 'account' || node.ownerUserId ? 'person' : 'role'}
                      onChange={(e) => nodeUpdate(node.id, e.target.value === 'person'
                        // Naming a person starts empty: pre-picking whoever sorts first in the
                        // directory would silently put this stage in the wrong hands.
                        ? { ownerKind: 'account', ownerUserId: null, ownerName: null, ownerRole: null, config: { ...node.config, resolver: 'fixed_role' } }
                        : { ownerKind: 'role', ownerUserId: null, ownerName: null, ownerRole: roles[0] ?? null, config: { ...node.config, ...(roles[0] ? { resolver: resolverFor(roles[0]) } : {}) } })}
                    >
                      <option value="role">{t('canvas.ownerRole')}</option>
                      <option value="person">{t('canvas.ownerPerson')}</option>
                    </Select>
                    {node.ownerKind === 'account' || node.ownerUserId ? (
                      <PersonMentionPicker
                        label={t('canvas.ownerPerson')}
                        people={people}
                        value={node.ownerUserId}
                        valueName={node.ownerName}
                        onSelect={(person) =>
                          nodeUpdate(node.id, {
                            ownerKind: 'account',
                            ownerUserId: person?.id ?? null,
                            ownerName: person?.fullName ?? null,
                            ownerRole: null,
                            ...(person ? { label: person.fullName } : {}),
                          })
                        }
                      />
                    ) : (
                      <Select
                        label={t('canvas.ownerRole')}
                        value={node.ownerRole ?? ''}
                        onChange={(e) => {
                          const role = e.target.value || null;
                          nodeUpdate(node.id, {
                            ownerRole: role,
                            ownerKind: role ? 'role' : 'none',
                            config: { ...node.config, ...(node.kind === 'approval' && role ? { resolver: resolverFor(role) } : {}) },
                          });
                        }}
                      >
                        <option value="">{t('canvas.noOwner')}</option>
                        {roles.map((r) => (
                          <option key={r} value={r}>
                            {roleName(r)}
                          </option>
                        ))}
                      </Select>
                    )}
                  </>
                )}
                {node.kind === 'approval' && node.stageGrant && (
                  // A stage can be held by a role, or granted to one named person through a rule. The board
                  // shows which of the two is in force and links to that rule; it does not grant anything
                  // itself, so there is one mechanism and not two.
                  <div className="cboard__holder">
                    <span className="cboard__holder-label">{t('canvas.heldBy')}</span>
                    {node.stageGrant.roleCode && (
                      <span className="cboard__holder-state">{t('canvas.heldByRole', { role: roleName(node.stageGrant.roleCode) })}</span>
                    )}
                    {node.stageGrant.personNames.length > 0 ? (
                      <span className="cboard__holder-state cboard__holder-state--named">
                        {t('canvas.heldByNamed', { names: node.stageGrant.personNames.join(t('canvas.nameSeparator')) })}
                      </span>
                    ) : (
                      !node.stageGrant.roleCode && <span className="cboard__holder-state">{t('canvas.heldByNobody')}</span>
                    )}
                    <Link className="cboard__holder-link" to={`/settings/rules?stepId=${node.stageGrant.stepId}`}>
                      {node.stageGrant.personNames.length > 0 ? t('canvas.openGrantRule') : t('canvas.grantOnePerson')}
                    </Link>
                  </div>
                )}
                {node.kind === 'approval' && (
                  <>
                    <Select
                      label={t('canvas.action')}
                      value={(node.config.actionKind as string) ?? 'approve'}
                      onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, actionKind: e.target.value } })}
                    >
                      <option value="approve">{t('docadmin.approve')}</option>
                      <option value="receive_and_approve">{t('docadmin.receiveApprove')}</option>
                    </Select>
                    <Select
                      label={t('canvas.returnTo')}
                      value={(node.config.returnTo as string) ?? 'creator'}
                      onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, returnTo: e.target.value } })}
                    >
                      <option value="creator">{t('docadmin.returnCreator')}</option>
                      <option value="accounts_admin">{t('docadmin.returnAccountsAdmin')}</option>
                    </Select>
                    <div className="cycles__spawns">
                      <p className="cycles__spawnsHead">{t('canvas.spawns')}</p>
                      {spawnsOf(node).map((spawn, i) => {
                        const all = spawnsOf(node);
                        const setSpawn = (patch: { typeCode?: string; required?: boolean }) =>
                          nodeUpdate(node.id, { config: { ...node.config, spawns: all.map((x, k) => (k === i ? { ...x, ...patch } : x)) } });
                        return (
                          <div key={i} className="cycles__spawnRow">
                            <Select label={t('canvas.spawnType')} value={spawn.typeCode} onChange={(e) => setSpawn({ typeCode: e.target.value })}>
                              <option value="">{t('canvas.spawnNone')}</option>
                              {(types.data?.items ?? []).filter((ty) => ty.enabled !== false).map((ty) => (
                                <option key={ty.id} value={ty.code}>{i18n.language === 'ar' ? ty.nameAr : ty.nameEn}</option>
                              ))}
                            </Select>
                            <label className="cycles__check">
                              <input type="checkbox" checked={spawn.required} onChange={(e) => setSpawn({ required: e.target.checked })} />
                              {t('canvas.spawnRequired')}
                            </label>
                            <IconButton label={t('canvas.delete')} onClick={() => nodeUpdate(node.id, { config: { ...node.config, spawns: all.filter((_, k) => k !== i) } })}>
                              <Trash2 size={13} />
                            </IconButton>
                          </div>
                        );
                      })}
                      <Button variant="secondary" size="sm" onClick={() => nodeUpdate(node.id, { config: { ...node.config, spawns: [...spawnsOf(node), { typeCode: '', required: true }] } })}>
                        <Plus size={14} />
                        {t('canvas.addSpawn')}
                      </Button>
                    </div>
                    <label className="cycles__check">
                      <input
                        type="checkbox"
                        checked={node.config.requiresSignature === true}
                        onChange={(e) => nodeUpdate(node.id, { config: { ...node.config, requiresSignature: e.target.checked } })}
                      />
                      {t('docadmin.stageSignature')}
                    </label>

                    {/* A stage can ask a question about the paper and send it down one of two sides. */}
                    <p className="cycles__spawnsHead">{t('canvas.condition')}</p>
                    {(() => {
                      const condition = conditionOf(node);
                      const targetOf = (branch: 'true' | 'false') => board.edges.find((e) => e.from === node.id && e.branch === branch)?.to ?? '';
                      const others = board.nodes.filter((n) => n.id !== node.id);
                      return condition ? (
                        <div className="cycles__condition">
                          <Input
                            label={t('canvas.conditionField')}
                            hint={t('canvas.conditionFieldHint')}
                            value={condition.field}
                            maxLength={40}
                            onChange={(e) => nodeUpdate(node.id, { condition: { ...condition, field: e.target.value } })}
                          />
                          <Select label={t('canvas.conditionOp')} value={condition.op} onChange={(e) => nodeUpdate(node.id, { condition: { ...condition, op: e.target.value } })}>
                            {['gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'contains'].map((op) => (
                              <option key={op} value={op}>{t(`canvas.op.${op}`)}</option>
                            ))}
                          </Select>
                          <Input label={t('canvas.conditionValue')} value={condition.value} maxLength={40} onChange={(e) => nodeUpdate(node.id, { condition: { ...condition, value: e.target.value } })} />
                          {(['true', 'false'] as const).map((branch) => (
                            <Select
                              key={branch}
                              label={t(`canvas.branch.${branch}`)}
                              value={targetOf(branch)}
                              onChange={(e) => setBranchTarget(node.id, branch, e.target.value || null)}
                            >
                              <option value="">{t('canvas.branchNone')}</option>
                              {others.map((n) => (
                                <option key={n.id} value={n.id}>{labelOf(n)}</option>
                              ))}
                            </Select>
                          ))}
                          <Button variant="secondary" size="sm" onClick={() => nodeUpdate(node.id, { condition: null })}>
                            {t('canvas.conditionRemove')}
                          </Button>
                        </div>
                      ) : (
                        <Button variant="secondary" size="sm" onClick={() => nodeUpdate(node.id, { condition: { field: 'amount', op: 'gt', value: '0' } })}>
                          <Plus size={14} /> {t('canvas.conditionAdd')}
                        </Button>
                      );
                    })()}
                  </>
                )}
              </div>
            )}
          />
        </div>
      </div>
    </>
  );
}
