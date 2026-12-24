/** The states a parent can be in and still let a required child through. */
const SETTLED_PARENT = new Set(['APPROVED', 'PAID', 'AT_PURCHASING']);

export interface ParentLink {
  parentId: string;
  /** The parent paper's code, read live from the parent itself — never a copy taken at spawn. */
  parentCode: string | null;
  parentTypeCode: string;
  /** The serial Navision issued the parent, read live; null until Navision numbers it. */
  parentNavCode: string | null;
  parentNumber: string | null;
  parentStatus: string;
  parentSummary: string;
  required: boolean;
  nodeLabel: string | null;
  branch: 'true' | 'false' | null;
  /** 'subflow' when the parent waits on this paper; 'spawn' for a paper a stage merely raised. */
  kind: 'spawn' | 'subflow';
}

export interface ChildLink {
  childId: string;
  /** The dependent paper's code, read live from the child itself. */
  childCode: string | null;
  childTypeCode: string;
  /** The serial Navision issued the child (inherited from its parent when they share the field). */
  childNavCode: string | null;
  childNumber: string | null;
  childStatus: string;
  childSummary: string;
  required: boolean;
  nodeLabel: string | null;
  branch: 'true' | 'false' | null;
  kind: 'spawn' | 'subflow';
  /** For a subflow link: the side the child sent the parent down, once it has. */
  resolvedBranch: 'true' | 'false' | null;
}

/**
 * A required parent that has not been approved holds the child back. An informational link never
 * does, and a parent that was cancelled or returned still counts as blocking, because the paper it
 * was meant to justify has not been accepted.
 */
export function blockingParents(parents: ParentLink[]): ParentLink[] {
  // A subflow parent is waiting on this paper, so it can never be the paper holding it back:
  // counting it would deadlock the pair, each waiting for the other to finish first.
  return parents.filter((p) => p.kind !== 'subflow' && p.required && !SETTLED_PARENT.has(p.parentStatus));
}
