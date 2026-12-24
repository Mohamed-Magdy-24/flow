import type pg from 'pg';
import { AppError, notFound } from '../shared/errors.js';
import type { Principal } from '../domain/authorization.js';
import { can, canOnDocumentType } from '../domain/capabilities.js';
import { blockingParents, type ChildLink, type ParentLink } from '../domain/document-links.js';
import type { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import { canOpenDocument } from './document-visibility.js';

export interface DocumentTree {
  parents: ParentLink[];
  children: ChildLink[];
}

/**
 * The paper-to-paper tree. Links are stored, never inferred from text, so a child always knows the
 * paper it came from and a parent always knows what it produced, whatever state either is in.
 */
export class DocumentLinkService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly docs?: DocumentRepository,
  ) {}

  /**
   * The tree as this person may see it. The cycle is defined by the administrator and everyone
   * follows it, but a paper's flow is visible only to people allowed that paper: someone granted
   * the CDV sees the CDV and its nodes, not the dependent paper it raised, unless they are also
   * allowed that second paper — then its flow appears too. Holding a stage on the linked paper,
   * or a manager's view of its factory, also counts as allowed; merely being its writer does not,
   * when the type itself was never granted to them.
   */
  async tree(p: Principal, documentId: string): Promise<DocumentTree> {
    if (!this.docs) return this.treeWith(this.pool, documentId);
    const doc = await this.docs.get(this.pool, documentId);
    if (!doc || !(await canOpenDocument(this.pool, this.docs, p, doc))) throw notFound('Document not found');
    const full = await this.treeWith(this.pool, documentId);
    const visible = async (id: string): Promise<boolean> => {
      if (can(p, 'admin.documentTypes')) return true;
      const linked = await this.docs!.get(this.pool, id);
      if (!linked) return false;
      if (canOnDocumentType(p, 'documents.create', linked.docTypeId)) return true;
      return linked.creatorId !== p.id && (await canOpenDocument(this.pool, this.docs!, p, linked));
    };
    const parents: ParentLink[] = [];
    for (const parent of full.parents) if (await visible(parent.parentId)) parents.push(parent);
    const children: ChildLink[] = [];
    for (const child of full.children) if (await visible(child.childId)) children.push(child);
    return { parents, children };
  }

  /** Whether another paper raised this one, which is what gives it its own number at birth. */
  async hasParent(tx: pg.PoolClient, documentId: string): Promise<boolean> {
    const r = await tx.query('SELECT 1 FROM document_links WHERE child_document_id = $1 LIMIT 1', [documentId]);
    return (r.rowCount ?? 0) > 0;
  }

  /** Called inside the submit transaction: a required parent that is not approved stops the paper. */
  async assertParentsAllowSubmit(tx: pg.PoolClient, documentId: string): Promise<void> {
    const { parents } = await this.treeWith(tx, documentId);
    const blocking = blockingParents(parents);
    if (blocking.length === 0) return;
    const first = blocking[0]!;
    throw new AppError(
      'forbidden',
      `This paper is linked to ${first.parentNumber ?? 'a parent paper'} (${first.parentStatus}), which is not approved yet`,
      // The refusal names the parent and its state, so the screen can say which paper is holding this one up
      // instead of telling the person they are not allowed to submit at all.
      { link: 'linked_parent_not_approved', parentNumber: first.parentNumber ?? '', parentStatus: first.parentStatus },
    );
  }

  /**
   * A parent edit reaches its dependent drafts in the same transaction: a child still in draft and
   * still carrying the parent's old summary takes the new one, so the pair never disagrees about
   * what the paper is for. A child someone has already edited, submitted or decided is theirs and
   * is never overwritten — its link still reads the parent's code and state live.
   */
  async syncDependentDrafts(tx: pg.PoolClient, parentId: string, beforeSummary: string, afterSummary: string): Promise<number> {
    if (beforeSummary === afterSummary) return 0;
    const r = await tx.query(
      `UPDATE documents c SET summary = $3, version = c.version + 1, updated_at = now()
         FROM document_links l
        WHERE l.parent_document_id = $1 AND l.child_document_id = c.id
          AND c.status = 'DRAFT' AND (c.summary = $2 OR c.summary LIKE '% · ' || $2)`,
      [parentId, beforeSummary, afterSummary],
    );
    return r.rowCount ?? 0;
  }

  private async treeWith(db: pg.Pool | pg.PoolClient, documentId: string): Promise<DocumentTree> {
    // Codes and states are joined live from the papers themselves, so a dependent paper always
    // shows its parent's current code and state — and a parent its child's — with no copied
    // snapshot to go stale when either paper is edited, numbered or decided.
    const select = `SELECT l.parent_document_id AS parent_id, l.child_document_id AS child_id,
                           p.number AS parent_number, p.status AS parent_status, p.summary AS parent_summary,
                           pt.code AS parent_type_code,
                           c.number AS child_number, c.status AS child_status, c.summary AS child_summary,
                           ct.code AS child_type_code,
                           l.required, l.branch, l.kind, l.resolved_branch, n.label AS node_label,
                           (SELECT v.value FROM document_reference_values v WHERE v.document_id = p.id
                             ORDER BY v.written_at, v.field_key LIMIT 1) AS parent_nav_code,
                           (SELECT v.value FROM document_reference_values v WHERE v.document_id = c.id
                             ORDER BY v.written_at, v.field_key LIMIT 1) AS child_nav_code`;
    const parents = await db.query(
      `${select} FROM document_links l JOIN documents p ON p.id = l.parent_document_id
       JOIN document_types pt ON pt.id = p.doc_type_id
       LEFT JOIN documents c ON c.id = l.child_document_id
       LEFT JOIN document_types ct ON ct.id = c.doc_type_id
       LEFT JOIN cycle_nodes n ON n.id = l.node_id
       WHERE l.child_document_id = $1 ORDER BY p.number NULLS LAST`,
      [documentId],
    );
    const children = await db.query(
      `${select} FROM document_links l JOIN documents c ON c.id = l.child_document_id
       JOIN document_types ct ON ct.id = c.doc_type_id
       LEFT JOIN documents p ON p.id = l.parent_document_id
       LEFT JOIN document_types pt ON pt.id = p.doc_type_id
       LEFT JOIN cycle_nodes n ON n.id = l.node_id
       WHERE l.parent_document_id = $1 ORDER BY c.number NULLS LAST`,
      [documentId],
    );
    return {
      parents: parents.rows.map((r) => ({
        parentId: r.parent_id as string,
        parentCode: (r.parent_number as string | null) ?? null,
        parentTypeCode: r.parent_type_code as string,
        parentNavCode: (r.parent_nav_code as string | null) ?? null,
        parentNumber: (r.parent_number as string | null) ?? null,
        parentStatus: r.parent_status as string,
        parentSummary: r.parent_summary as string,
        required: r.required === true,
        nodeLabel: (r.node_label as string | null) ?? null,
        branch: (r.branch as 'true' | 'false' | null) ?? null,
        kind: (r.kind as 'spawn' | 'subflow' | null) ?? 'spawn',
      })),
      children: children.rows.map((r) => ({
        childId: r.child_id as string,
        childCode: (r.child_number as string | null) ?? null,
        childTypeCode: r.child_type_code as string,
        childNavCode: (r.child_nav_code as string | null) ?? null,
        childNumber: (r.child_number as string | null) ?? null,
        childStatus: r.child_status as string,
        childSummary: r.child_summary as string,
        required: r.required === true,
        nodeLabel: (r.node_label as string | null) ?? null,
        branch: (r.branch as 'true' | 'false' | null) ?? null,
        kind: (r.kind as 'spawn' | 'subflow' | null) ?? 'spawn',
        resolvedBranch: (r.resolved_branch as 'true' | 'false' | null) ?? null,
      })),
    };
  }
}
