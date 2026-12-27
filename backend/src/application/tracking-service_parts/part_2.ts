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
