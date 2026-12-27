/**
 * Live canvas validation (#3): the same route rules the server enforces on
 * save (backend domain/canvas-routing.ts branchGraphProblem + duplicate ids),
 * checked on every edit so problems surface in the canvas, not after save.
 * Pure and board-shaped like canvasSimulation, so it is unit-testable and the
 * panel is a thin render of its result. Issues carry i18n keys, not words.
 */

export interface ValidationNode {
  id: string;
  kind: string;
  label: string;
  ownerKind?: string;
  ownerUserId?: string | null;
  ownerRole?: string | null;
  condition?: {[key: string]: unknown} | null;
  stageGrant?: { personIds: string[] } | null;
}

export interface ValidationEdge {
  from: string;
  to: string;
  branch?: string | null;
}

export interface CanvasIssue {
  /** i18n key under canvas.validation.* */
  code: string;
  severity: 'error' | 'warning';
  nodeId?: string;
  label?: string;
}

/** Kinds that must have a holder to ever move a paper (cycle stages). */
const HOLDER_KINDS = new Set(['approval']);

export function validateCanvas(nodes: readonly ValidationNode[], edges: readonly ValidationEdge[]): CanvasIssue[] {
  const issues: CanvasIssue[] = [];
  const byId = new Map<string, ValidationNode>();
  for (const node of nodes) {
    if (byId.has(node.id)) issues.push({ code: 'duplicateId', severity: 'error', nodeId: node.id, label: node.label });
    byId.set(node.id, node);
  }
  const seenEdges = new Set<string>();
  for (const edge of edges) {
    const key = `${edge.from}->${edge.to}:${edge.branch ?? ''}`;
    if (seenEdges.has(key)) issues.push({ code: 'duplicateEdge', severity: 'error', nodeId: edge.from, label: byId.get(edge.from)?.label });
    seenEdges.add(key);
    if (!byId.has(edge.from) || !byId.has(edge.to)) issues.push({ code: 'danglingEdge', severity: 'error' });
    if (edge.from === edge.to) issues.push({ code: 'selfEdge', severity: 'error', nodeId: edge.from, label: byId.get(edge.from)?.label });
  }
  for (const node of nodes) {
    const outgoing = edges.filter((e) => e.from === node.id);
    const hasCondition = node.condition !== null && node.condition !== undefined;
    const sides = outgoing.filter((e) => e.branch === 'true' || e.branch === 'false');
    if (node.kind === 'subflow' || hasCondition) {
      const oneEach = sides.filter((e) => e.branch === 'true').length === 1 && sides.filter((e) => e.branch === 'false').length === 1;
      if (outgoing.length !== 2 || !oneEach) {
        issues.push({ code: 'branchSides', severity: 'error', nodeId: node.id, label: node.label });
      }
    } else {
      if (outgoing.some((e) => e.branch)) issues.push({ code: 'branchWithoutCondition', severity: 'error', nodeId: node.id, label: node.label });
      if (outgoing.length > 1) issues.push({ code: 'tooManyOutgoing', severity: 'error', nodeId: node.id, label: node.label });
    }
    if (HOLDER_KINDS.has(node.kind)) {
      const held = (node.ownerKind === 'account' && node.ownerUserId)
        || (node.ownerKind === 'role' && node.ownerRole)
        || (node.stageGrant?.personIds.length ?? 0) > 0;
      if (!held) issues.push({ code: 'noHolder', severity: 'warning', nodeId: node.id, label: node.label });
    }
  }
  // Orphan / unreachable: walk from triggers (or cards nothing points at, the
  // server's approvalOrder roots); a stage the walk never reaches never runs.
  if (nodes.length > 1) {
    const pointedAt = new Set(edges.map((e) => e.to));
    const triggers = nodes.filter((n) => n.kind === 'trigger');
    const roots = triggers.length > 0 ? triggers : nodes.filter((n) => !pointedAt.has(n.id));
    const visited = new Set<string>();
    const queue = roots.map((n) => n.id);
    while (queue.length > 0) {
      const id = queue.shift()!;
      if (visited.has(id) || !byId.has(id)) continue;
      visited.add(id);
      for (const edge of edges) if (edge.from === id) queue.push(edge.to);
    }
    for (const node of nodes) {
      if (!visited.has(node.id)) issues.push({ code: 'unreachable', severity: 'warning', nodeId: node.id, label: node.label });
    }
  }
  return issues;
}
