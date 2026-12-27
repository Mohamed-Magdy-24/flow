import { type Principal } from '../../domain/authorization.js';
import { labelKeyOf } from '../../domain/form-schema.js';
import type { PaperFacts } from '../../domain/rules/condition.js';
import type { DocumentRow } from '../../infrastructure/repositories/document-repository.js';
import { cycleGraphState } from '../../domain/cycle-graph-state.js';
import { DocumentReadService } from './part_0.js';

const __proto_DocumentReadService_cycleGraph: DocumentReadService['cycleGraph'] = async function(this: DocumentReadService, doc: DocumentRow, steps: readonly { stepNo: number; roleCode: string | null; assigneeUserId?: string | null; requiresSignature?: boolean }[], timelineSteps: Record<string, unknown>[], names: boolean) {
    const nodeRows = await this.pool.query(
      'SELECT cn.id, cn.kind, cn.label, cn.icon, cn.pos_x, cn.pos_y, cn.owner_kind, cn.owner_role, cn.step_no, cn.condition, u.full_name AS owner_name FROM cycle_nodes cn LEFT JOIN users u ON u.id = cn.owner_user_id WHERE cn.workflow_id = $1 ORDER BY cn.pos_x, cn.pos_y',
      [doc.workflowId],
    );
    const edgeRows = await this.pool.query('SELECT from_node, to_node, branch FROM cycle_edges WHERE workflow_id = $1', [doc.workflowId]);
    const signatureByStep = new Map(steps.map((s) => [s.stepNo, s.requiresSignature === true]));
    type GraphNode = {
      id: string; kind: string; label: string; icon: string; posX: number; posY: number;
      ownerKind: string; ownerName: string | null; ownerRole: string | null; stepNo: number | null;
      condition: { field: string; op: string } | null; requiresSignature: boolean;
    };
    let nodes: GraphNode[] = nodeRows.rows.map((n) => {
      const condition = n.condition as { field?: unknown; op?: unknown } | null;
      const person = n.owner_kind === 'account';
      return {
        id: n.id as string,
        kind: n.kind as string,
        label: person && !names ? 'canvas.personLabel' : (n.label as string),
        icon: n.icon as string,
        posX: Number(n.pos_x),
        posY: Number(n.pos_y),
        ownerKind: n.owner_kind as string,
        ownerName: names ? ((n.owner_name as string | null) ?? null) : null,
        ownerRole: (n.owner_role as string | null) ?? null,
        stepNo: (n.step_no as number | null) ?? null,
        condition: condition && typeof condition.field === 'string' && typeof condition.op === 'string' ? { field: condition.field, op: condition.op } : null,
        requiresSignature: n.step_no !== null && signatureByStep.get(n.step_no as number) === true,
      };
    });
    let edges = edgeRows.rows.map((e) => ({
      from: e.from_node as string,
      to: e.to_node as string,
      branch: (e.branch as 'true' | 'false' | null) ?? null,
    }));
    if (nodes.length === 0) {
      nodes = [
        { id: 'trigger', kind: 'trigger', label: 'canvas.triggerLabel', icon: 'send', posX: 40, posY: 40, ownerKind: 'none', ownerName: null, ownerRole: null, stepNo: null, condition: null, requiresSignature: false },
        ...[...steps].sort((a, b) => a.stepNo - b.stepNo).map((s, index) => ({
          id: `stage-${s.stepNo}`,
          kind: 'approval',
          label: s.roleCode ?? 'canvas.personLabel',
          icon: s.assigneeUserId ? 'user' : 'check',
          posX: 340 + (index % 3) * 320,
          posY: 40 + Math.floor(index / 3) * 160,
          ownerKind: s.assigneeUserId ? 'account' : 'role',
          ownerName: null,
          ownerRole: s.roleCode,
          stepNo: s.stepNo,
          condition: null,
          requiresSignature: s.requiresSignature === true,
        })),
      ];
    }
    if (edges.length === 0 && nodes.length > 1) {
      const ordered = [
        ...nodes.filter((n) => n.kind === 'trigger'),
        ...nodes.filter((n) => n.kind === 'approval').sort((a, b) => (a.stepNo ?? 999) - (b.stepNo ?? 999)),
      ];
      edges = ordered.slice(0, -1).map((n, i) => ({ from: n.id, to: ordered[i + 1]!.id, branch: null }));
    }
    const state = cycleGraphState({
      nodes,
      edges,
      status: doc.status,
      currentStep: doc.currentStep,
      revision: doc.revision,
      decisions: timelineSteps.map((x) => ({
        stepNo: x.step_no as number,
        revision: x.revision as number,
        decision: (x.decision as string | null) ?? null,
        decidedAt: (x.decided_at as Date | null) ?? null,
        branchSide: (x.branch_side as 'true' | 'false' | null) ?? null,
      })),
    });
    return {
      nodes: nodes.map((n) => ({ ...n, state: state.nodeStates[n.id] ?? 'upcoming' })),
      edges: edges.map((e, i) => ({ ...e, state: state.edgeStates[i] ?? 'upcoming' })),
      takenBranchByNode: state.takenBranchByNode,
    };
  };
try { DocumentReadService.prototype.cycleGraph = __proto_DocumentReadService_cycleGraph; } catch { queueMicrotask(() => { DocumentReadService.prototype.cycleGraph = __proto_DocumentReadService_cycleGraph; }); }

const __proto_DocumentReadService_voucherData: DocumentReadService['voucherData'] = async function(this: DocumentReadService, p: Principal, id: string) {
    const detail = await this.detail(p, id);
    const type = await this.typeById(this.pool, detail.docTypeId);
    const signatures: { stepNo: number; revision: number; signerUserId: string; signerName: string; signerPublicId: string; signerRoleCode: string | null; dataUrl: string }[] = [];
    // The sheet and the PDF carry the current cycle's signatures. A mark from a revision that was
    // returned and resubmitted is history (the timeline keeps it), not a signature on this paper:
    // printing it beside the new one would put two marks, possibly two people's, at one anchor.
    for (const mark of (await this.signatures.marks(this.pool, id)).filter((m) => m.revision === detail.revision)) {
      const image = await this.signatures.image(this.pool, id, mark.stepNo, mark.revision);
      if (image) {
        signatures.push({
          stepNo: mark.stepNo,
          revision: mark.revision,
          signerUserId: mark.signerId,
          signerName: mark.signerName,
          signerPublicId: mark.signerPublicId,
          signerRoleCode: mark.signerRoleCode,
          dataUrl: `data:${image.mime};base64,${image.bytes.toString('base64')}`,
        });
      }
    }
    // The sheet prints the field labels the type was built with, never the stored keys, and only
    // the fields the reader may see.
    const visible = new Set(detail.fields.map((f) => f.key));
    const fields = (type.formSchema.fields ?? []).filter((f) => visible.has(f.key)).map((f) => ({
      key: f.key,
      labelKey: labelKeyOf(f),
      labelEn: f.labelEn ?? null,
      labelAr: f.labelAr ?? null,
      type: f.type,
      options: f.options ?? [],
    }));
    return { detail, typeNameEn: type.nameEn, typeNameAr: type.nameAr, fields, signatures, signaturePlacements: type.signaturePlacements };
  };
try { DocumentReadService.prototype.voucherData = __proto_DocumentReadService_voucherData; } catch { queueMicrotask(() => { DocumentReadService.prototype.voucherData = __proto_DocumentReadService_voucherData; }); }

export const paperFactsOf = (doc: { id: string; siteId: string; departmentId: string | null; docTypeId: string; status: string; creatorId: string; amount?: string | null; currentStep?: number | null }): PaperFacts => ({
  id: doc.id,
  siteId: doc.siteId,
  departmentId: doc.departmentId,
  documentTypeId: doc.docTypeId,
  status: doc.status,
  creatorId: doc.creatorId,
  amount: doc.amount === null || doc.amount === undefined ? null : Number(doc.amount),
  stepNo: doc.currentStep ?? null,
});
