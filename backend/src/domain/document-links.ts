/** The states a parent can be in and still let a required child through. */
const SETTLED_PARENT = new Set(['APPROVED', 'PAID', 'AT_PURCHASING']);

export interface ParentLink {
  parentId: string;
  /** The parent paper's code, read live from the parent itself — never a copy taken at spawn. */
  parentCode: string | null;
  parentTypeCode: string;
  parentNumber: string | null;
  parentStatus: string;
  parentSummary: string;
  required: boolean;
  nodeLabel: string | null;
  branch: 'true' | 'false' | null;
}

export interface ChildLink {
  childId: string;
  /** The dependent paper's code, read live from the child itself. */
  childCode: string | null;
  childTypeCode: string;
  childNumber: string | null;
  childStatus: string;
  childSummary: string;
  required: boolean;
  nodeLabel: string | null;
  branch: 'true' | 'false' | null;
}

/**
 * A required parent that has not been approved holds the child back. An informational link never
 * does, and a parent that was cancelled or returned still counts as blocking, because the paper it
 * was meant to justify has not been accepted.
 */
export function blockingParents(parents: ParentLink[]): ParentLink[] {
  return parents.filter((p) => p.required && !SETTLED_PARENT.has(p.parentStatus));
}
