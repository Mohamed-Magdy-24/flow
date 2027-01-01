/**
 * What the stuck-paper list may be narrowed by. Every field narrows the same list: the scope that decides
 * what a person may see at all runs first, so no filter can widen it.
 */
export interface StuckOptions {
  minHours: number;
  siteId?: string | null;
  typeCode?: string | null;
  holder?: string | null;
  /** Calendar days the paper reached the stage it is sitting in, inclusive. Whole UTC days. */
  from?: string | null;
  to?: string | null;
  /** Whose papers to show: everything in scope, the ones the viewer raised, or his department's. */
  whose?: 'all' | 'mine' | 'department' | null;
}

export interface MovementTargets {
  currentSiteId: string;
  currentSiteCode: string;
  items: { id: string; code: string; nameEn: string; nameAr: string }[];
}

export interface HolderLoad {
  userId: string;
  name: string;
  count: number;
  oldestHours: number;
  oldestDocumentId: string;
  oldestNumber: string | null;
}

export interface TrailEvent {
  kind: 'arrived' | 'received' | 'approved' | 'returned' | 'submit' | 'relay' | 'withdraw' | 'transfer';
  step: number | null;
  actor: string | null;
  at: string;
  /** Hours since the previous event, so each gap shows how long the paper sat. */
  gapHours: number;
  /** On a decision, which side of a branch the paper took; null when the stage has no branch. */
  side?: 'true' | 'false' | null;
}
