import type { AttachmentSlot, DocumentStatus, DocumentStatusEntry, FieldDefinition, SignaturePlacement } from "./DocumentAndIdentityTypes";
import type { DocumentReference, DocumentSystemEvent } from "./IntegrationAndRulesTypes";
import type { StagePermissions } from "./DocumentAndIdentityTypes";
import type { CycleGraph } from "./CycleGraphTypes";

export type { CycleEdgeState, CycleGraph, CycleGraphEdge, CycleGraphNode, CycleNodeState } from "./CycleGraphTypes";

export interface DocumentMovement {
  id: string;
  fromSiteId: string | null;
  fromSiteCode: string | null;
  toSiteId: string;
  toSiteCode: string;
  sentBy: string;
  sentByName: string;
  sentAt: string;
  receivedBy: string | null;
  receivedByName: string | null;
  receivedAt: string | null;
  note: string | null;
}

export interface DocumentDetail {
  id: string;
  number: string | null;
  typeCode: string;
  /** The connections this account could send the paper through: its own, and the ones shared with it. */
  connections: { id: string; code: string; nameEn: string; nameAr: string; mine: boolean; ownerName: string | null; sharedByName: string | null; health: 'unknown' | 'healthy' | 'unhealthy' }[];
  /** The type's field definitions travel with the paper, so labels never fall back to raw keys. */
  fields: FieldDefinition[];
  siteCode: string;
  /** The factory's own name, so a screen never shows a bare code. */
  siteNameEn: string;
  siteNameAr: string;
  /** The department the document belongs to, which is what the section field shows. */
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  siteId: string;
  creatorName: string;
  /** His 17.7: custody on a person, chosen at upload; the holder is who settles it. */
  custody?: boolean;
  custodyHolderName?: string | null;
  creatorId?: string;
  creatorPublicId?: string;
  creatorHasAvatar?: boolean;
  minAttachments?: number;
  attachmentSlots?: AttachmentSlot[];
  signaturePlacements?: SignaturePlacement[];
  createdAt: string;
  status: DocumentStatus;
  currentStep: number | null;
  stepRole: string | null;
  stepTotal: number | null;
  summary: string;
  /** Demo paper (#51): marked draft, never submittable; absent from older servers. */
  isDemo?: boolean;
  amount: string | null;
  currency: string | null;
  payload: {[key: string]: unknown};
  /** The codes a system outside Flow wrote onto this paper, and the fields still waiting for one. */
  references: DocumentReference[];
  /** What systems did to the paper, for the timeline. Never among the decisions. */
  systemEvents: DocumentSystemEvent[];
  /** The field keys this reader was not given, by name: the paper says what it left out. */
  fieldsLeftOut?: string[];
  version: number;
  revision: number;
  returnedComment: string | null;
  actions: { approve: boolean; receive: boolean; return: boolean; relay: boolean; edit: boolean; submit: boolean; withdraw: boolean; purchase: boolean; pay: boolean; cancel: boolean; delete?: boolean; forward?: boolean; reassign?: boolean; exportPdf?: boolean; print?: boolean; chat?: boolean; waitingReason?: boolean };
  payment: { reference: string; note: string | null; paidBy: string; paidByName: string; paidAt: string } | null;
  onBehalfOfName: string | null;
  /** The date the paper stands under: a return deadline while it is back with its writer, a stage deadline while it waits. */
  deadline: { kind: 'resubmit' | 'step'; stepNo: number | null; dueAt: string; hoursLeft: number; overdue: boolean } | null;
  pendingHolders: { id: string; name: string; hasAvatar?: boolean; onBehalfOfName?: string }[];
  /** True when the stage is open to someone a rule granted it to, so the line says so. */
  pendingHoldersOpen?: boolean;
  /** Stage x/y, cleared percent and days to the deadline (#19); absent from older servers. */
  progress?: { stage: number; total: number; percent: number; daysLeft: number | null; overdue: boolean };
  /** Who the paper waits on now, name and photo (#20); null when it waits on nobody. */
  blocker?: { stage: number; roleCode: string | null; holders: { id: string; name: string; hasAvatar?: boolean; onBehalfOfName?: string }[]; waitingHours: number | null; since: string | null } | null;
  /** Parallel approval (#15): approvers this stage needs and how many have approved. */
  quorum?: { required: number; approved: number } | null;
  /** Current stage's view/edit matrix (#41) and what it gives this account. */
  currentStagePermissions?: StagePermissions | null;
  myStageAccess?: { view: boolean; edit: boolean } | null;
  /** Why the paper waits at this stage, written by its holder (#22). */
  waitingReason?: { reason: string; byName: string | null; at: string } | null;
  /** Estimated completion from this cycle's decided stages (#21); null with no history. */
  forecast?: { estimatedAt: string; remainingHours: number; samples: number; stages: { stepNo: number; medianHours: number; samples: number }[] } | null;
  /** Only present for accounts holding paper tracking. */
  where?: { step: number; roleCode: string; since: string; hours: number; holders: { id: string; name: string; hasAvatar?: boolean; onBehalfOfName?: string }[] } | null;
  steps: { step_no: number; revision: number; decision: string | null; comment: string | null; decided_at: string | null; assignee_name: string | null; on_behalf_name: string | null; signed?: boolean; signed_at?: string | null; signer_name?: string | null; signer_public_id?: string | null; signer_role_code?: string | null; branch_side?: 'true' | 'false' | null }[];
  handover: { step_no: number | null; kind: string; handed_over_at: string; reason: string | null; actor_name: string }[];
  cycleGraph?: CycleGraph;
  workflowSteps: { stepNo: number; roleCode: string | null; assigneeUserId?: string | null; assigneeName?: string | null; returnTo?: 'creator' | 'accounts_admin'; requiresSignature?: boolean; approvalQuorum?: number; actionKind?: string; subflowTypeCode?: string | null; subflowLabel?: string | null; stagePermissions?: StagePermissions }[];
  /** The type's status list, in the order everyone reads it. */
  statuses: DocumentStatusEntry[];
  /** The entry from that list the document stands at now. */
  currentStatus: DocumentStatusEntry | null;
  /** The stage the document waits on needs the approver's signature. */
  signatureRequired: boolean;
  /** True when this account has its own signature on file; an approval applies it automatically. */
  signatureOnFile: boolean;
}

export interface OpenReceipt {
  userId: string;
  name: string;
  publicId: string;
  firstOpenedAt: string;
  lastOpenedAt: string;
  openCount: number;
}

export interface NotificationItem {
  id: string;
  documentId: string | null;
  event: string;
  payload: { typeCode?: string; conversationId?: string; senderName?: string;
    typeCodes?: string[]; excerpt?: string; hours?: number; step?: number; note?: string; title?: string; from?: string; reason?: string;
    /** A deadline a notice points at, and the cycle a creation notice describes. */
    dueAt?: string; kind?: string; code?: string; name?: string; number?: string; steps?: number;
    /** Smart stage notice, automation words, failure reason, privilege change. */
    summary?: string; totalSteps?: number; paperNumber?: string; parentNumber?: string;
    subjectAr?: string; subjectEn?: string; bodyAr?: string; bodyEn?: string;
    workflowNameAr?: string; workflowNameEn?: string; reasonCode?: string;
    requestId?: string; operation?: string;
    /** The person a notice is about (the new-member notice), so it can open their profile. */
    userId?: string; departmentName?: string; departmentNameAr?: string;
    /** Why a paper came back, in the words of the person who returned it. */
    comment?: string;
    /** Who holds the paper at the stage it just moved to. */
    holderNames?: string };
  readAt: string | null;
  createdAt: string;
  /** Approve/return offered on this notice (#36), with the paper version they decide. */
  actions?: ('approve' | 'return')[];
  documentVersion?: number | null;
}

/** Account statuses: the one place the wire literals live; compare against these members. */
export const UserAccountStatus = { Active: 'active', Disabled: 'disabled' } as const;
export type UserAccountStatus = typeof UserAccountStatus[keyof typeof UserAccountStatus];

export interface UserWithSites {
  id: string;
  fullName: string;
  email: string;
  siteIds: string[];
  roleCodes: string[];
  departmentId: string | null;
  status?: UserAccountStatus;
}

export interface Delegation {
  id: string;
  delegatorId: string;
  delegatorName: string;
  delegateId: string;
  delegateName: string;
  startsAt: string;
  endsAt: string;
  docTypeIds: string[] | null;
  /** Set only for an escalation transfer (#13): the one paper this deputy may act on. */
  documentId?: string | null;
  origin?: string;
  /** Set when the delegate accepted; a delegation is not in force before that (his section 32). */
  acceptedAt?: string | null;
  /** Set when the delegate declined; it never takes effect. */
  declinedAt?: string | null;
}

export interface Department {
  id: string;
  siteId: string;
  nameEn: string;
  nameAr: string;
  managerUserId: string | null;
}

export interface AttachmentItem {
  id: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  uploadedBy: string;
  uploadedByName: string;
  slotKey?: string | null;
  createdAt: string;
}
