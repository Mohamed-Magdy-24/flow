/**
 * Autobuild (#2): generate a whole approval cycle from the answers a manager actually has —
 * the roles in order, and optionally "over this amount, one more approver" — instead of drawing
 * every card and wire by hand. The result is an ordinary canvas input: the board shows it, the
 * manager edits it, and the existing save path validates and persists it. Nothing is saved here.
 */

export interface AutobuildInput {
  /** Role codes in approval order, first approver first. */
  roles: string[];
  /** When set with thresholdRole, papers over this amount take one extra stage. */
  threshold?: number | null;
  thresholdRole?: string | null;
  /** Stages that must sign, by role code. */
  signatureRoles?: string[];
}

export interface AutobuildNode {
  id: string; kind: string; label: string; icon: string; posX: number; posY: number;
  ownerKind: 'role' | 'none'; ownerUserId: null; ownerRole: string | null; stepNo: number | null;
  config: { [key: string]: unknown };
  condition: { field: string; op: 'gt'; value: string } | null;
}
export interface AutobuildCanvas { nodes: AutobuildNode[]; edges: { from: string; to: string; branch: 'true' | 'false' | null }[] }

const COL_W = 340;
const ROW_H = 200;

export function autobuildCycle(input: AutobuildInput): AutobuildCanvas {
  const roles = input.roles.map((r) => r.trim()).filter(Boolean).slice(0, 12);
  if (roles.length === 0) throw new Error('Autobuild needs at least one approver role');
  const signatures = new Set(input.signatureRoles ?? []);
  const threshold = typeof input.threshold === 'number' && Number.isFinite(input.threshold) && input.threshold >= 0
    ? input.threshold : null;
  const thresholdRole = threshold !== null ? (input.thresholdRole ?? '').trim() || null : null;

  const nodes: AutobuildNode[] = [{
    id: 'auto-trigger', kind: 'trigger', label: 'canvas.triggerLabel', icon: 'send',
    posX: 40, posY: 40, ownerKind: 'none', ownerUserId: null, ownerRole: null, stepNo: null,
    config: {}, condition: null,
  }];
  const edges: AutobuildCanvas['edges'] = [];

  // The chain of approval stages; the threshold stage, when asked for, sits right after the
  // first approver and is reached only on the true side of that approver's amount condition.
  const chain: { id: string; role: string }[] = roles.map((role, i) => ({ id: `auto-stage-${i + 1}`, role }));
  let extraId: string | null = null;
  if (thresholdRole) {
    extraId = 'auto-stage-threshold';
    chain.splice(1, 0, { id: extraId, role: thresholdRole });
  }

  chain.forEach((stage, index) => {
    const slot = index + 1; // the trigger holds slot 0 of the snake layout
    const row = Math.floor(slot / 3);
    const col = row % 2 === 0 ? slot % 3 : 2 - (slot % 3);
    nodes.push({
      id: stage.id, kind: 'approval', label: stage.role, icon: 'check',
      posX: 40 + col * COL_W, posY: 40 + row * ROW_H,
      ownerKind: 'role', ownerUserId: null, ownerRole: stage.role, stepNo: index + 1,
      config: signatures.has(stage.role) ? { requiresSignature: true } : {},
      condition: extraId && index === 0
        ? { field: 'amount', op: 'gt', value: String(threshold) }
        : null,
    });
  });

  edges.push({ from: 'auto-trigger', to: chain[0]!.id, branch: null });
  for (let i = 0; i < chain.length - 1; i += 1) {
    const from = chain[i]!;
    const to = chain[i + 1]!;
    if (extraId && i === 0) {
      // Over the threshold: the extra approver, then onward. At or under it: straight past.
      edges.push({ from: from.id, to: to.id, branch: 'true' });
      const after = chain[i + 2];
      if (after) {
        edges.push({ from: from.id, to: after.id, branch: 'false' });
      } else {
        // The engine refuses a condition whose chosen side is unconnected, so the false side
        // ends the route through an action card instead of dangling.
        nodes.push({
          id: 'auto-end', kind: 'action', label: 'canvas.endLabel', icon: 'flag',
          posX: 40 + ((chain.length + 1) % 3) * COL_W, posY: 40 + Math.floor((chain.length + 1) / 3) * ROW_H,
          ownerKind: 'none', ownerUserId: null, ownerRole: null, stepNo: null, config: {}, condition: null,
        });
        edges.push({ from: from.id, to: 'auto-end', branch: 'false' });
      }
    } else if (extraId && i === 1) {
      edges.push({ from: from.id, to: to.id, branch: null });
    } else {
      edges.push({ from: from.id, to: to.id, branch: null });
    }
  }
  // A one-role cycle with a threshold stage: the false side ends the route, so it needs no wire;
  // the true side already reaches the extra stage, which is then the last stage.
  return { nodes, edges };
}
