/** One global instant-search hit (#28); amount absent when field rules withhold it. */
export interface GlobalSearchItem {
  id: string;
  number: string | null;
  summary: string;
  status: string;
  currentStep: number | null;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  siteId: string;
  siteCode: string;
  amount?: string | null;
  currency: string | null;
  creatorName: string;
  updatedAt: string;
  matchedOn: ('number' | 'summary' | 'amount' | 'person' | 'attachment')[];
  attachmentName: string | null;
}

/** Per-cycle health (#46); score null until a stage has been decided. */
export interface CycleHealthRow {
  workflowId: string;
  code: string;
  name: string;
  typeCode: string | null;
  typeNameEn: string | null;
  typeNameAr: string | null;
  submitted: number;
  pending: number;
  decided: number;
  score: number | null;
  returnRate: { submitted: number; returned: number; rate: number | null };
  avgStageHours: number | null;
  blockingStage: { stepNo: number; roleCode: string | null; assigneeName: string | null; pending: number; oldestPendingHours: number | null } | null;
  stages: {
    stepNo: number; roleCode: string | null; assigneeName: string | null;
    decided: number; returned: number; avgHours: number | null;
    pending: number; oldestPendingHours: number | null; returnRate: number | null;
  }[];
}

