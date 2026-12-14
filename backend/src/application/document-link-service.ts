import type pg from 'pg';
import { AppError } from '../shared/errors.js';
import { blockingParents, type ChildLink, type ParentLink } from '../domain/document-links.js';

export interface DocumentTree {
  parents: ParentLink[];
  children: ChildLink[];
}

/**
 * The paper-to-paper tree. Links are stored, never inferred from text, so a child always knows the
 * paper it came from and a parent always knows what it produced, whatever state either is in.
 */
export class DocumentLinkService {
  constructor(private readonly pool: pg.Pool) {}

  async tree(documentId: string): Promise<DocumentTree> {
    return this.treeWith(this.pool, documentId);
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

  private async treeWith(db: pg.Pool | pg.PoolClient, documentId: string): Promise<DocumentTree> {
    const select = `SELECT l.parent_document_id AS parent_id, l.child_document_id AS child_id,
                           p.number AS parent_number, p.status AS parent_status, p.summary AS parent_summary,
                           c.number AS child_number, c.status AS child_status, c.summary AS child_summary,
                           l.required, l.branch, n.label AS node_label`;
    const parents = await db.query(
      `${select} FROM document_links l JOIN documents p ON p.id = l.parent_document_id
       LEFT JOIN documents c ON c.id = l.child_document_id LEFT JOIN cycle_nodes n ON n.id = l.node_id
       WHERE l.child_document_id = $1 ORDER BY p.number NULLS LAST`,
      [documentId],
    );
    const children = await db.query(
      `${select} FROM document_links l JOIN documents c ON c.id = l.child_document_id
       LEFT JOIN documents p ON p.id = l.parent_document_id LEFT JOIN cycle_nodes n ON n.id = l.node_id
       WHERE l.parent_document_id = $1 ORDER BY c.number NULLS LAST`,
      [documentId],
    );
    return {
      parents: parents.rows.map((r) => ({
        parentId: r.parent_id as string,
        parentNumber: (r.parent_number as string | null) ?? null,
        parentStatus: r.parent_status as string,
        parentSummary: r.parent_summary as string,
        required: r.required === true,
        nodeLabel: (r.node_label as string | null) ?? null,
        branch: (r.branch as 'true' | 'false' | null) ?? null,
      })),
      children: children.rows.map((r) => ({
        childId: r.child_id as string,
        childNumber: (r.child_number as string | null) ?? null,
        childStatus: r.child_status as string,
        childSummary: r.child_summary as string,
        required: r.required === true,
        nodeLabel: (r.node_label as string | null) ?? null,
        branch: (r.branch as 'true' | 'false' | null) ?? null,
      })),
    };
  }
}
