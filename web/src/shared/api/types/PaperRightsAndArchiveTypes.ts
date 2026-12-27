import type { FieldDefinition, SignaturePlacement } from "./DocumentAndIdentityTypes";
import type { DocumentDetail } from "./DocumentDetailTypes";
import type { PaperPermissionKind } from "./CommunicationAndAdminTypes";

export interface PaperGrant {
  permission: string;
  siteId: string;
  counterpartSiteId: string | null;
}

export interface PaperGrantRow extends PaperGrant {
  siteCode: string;
  counterpartSiteCode: string | null;
  grantedByName: string | null;
  createdAt: string;
}

export interface PaperPermissionPerson {
  id: string;
  publicId: string;
  fullName: string;
  roleCodes: string[];
  siteIds: string[];
  grants: PaperGrantRow[];
}

export interface PaperPermissionOverview {
  kinds: PaperPermissionKind[];
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  users: PaperPermissionPerson[];
}

export interface PrintRecord {
  id: string;
  userId: string;
  userName: string;
  siteCode: string;
  copy: 'soft' | 'hard';
  printedAt: string;
}

export interface PrintSheet {
  detail: DocumentDetail;
  typeNameEn: string;
  typeNameAr: string;
  /** The field definitions the type was built with, so the sheet prints labels, not keys. */
  fields: FieldDefinition[];
  signatures: { stepNo: number; revision: number; signerUserId?: string; signerName?: string; signerPublicId?: string; signerRoleCode?: string | null; dataUrl: string }[];
  signaturePlacements?: SignaturePlacement[];
}

export interface ArchiveItem {
  id: string;
  siteId: string;
  siteCode: string;
  typeCode: string;
  title: string;
  referenceNo: string | null;
  docDate: string;
  notes: string | null;
  fileCount: number;
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface ArchiveLink { documentId: string; number: string | null; summary: string; status: string; typeCode: string }

export interface ArchiveLinkedItem { id: string; title: string; referenceNo: string | null; docDate: string; typeCode: string }

export interface ArchiveFile {
  id: string;
  itemId: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  uploadedBy: string;
  uploadedByName: string;
  createdAt: string;
}

/** Archive import row outcomes: the one place the wire literals live. */
export const ArchiveImportRowStatus = { Created: 'created', Duplicate: 'duplicate', Failed: 'failed' } as const;
export type ArchiveImportRowStatus = typeof ArchiveImportRowStatus[keyof typeof ArchiveImportRowStatus];

export interface ArchiveImportReport {
  created: number; duplicates: number; failed: number;
  rows: { file: string; status: ArchiveImportRowStatus; error?: string }[];
}

export interface StuckDocument { id: string; number: string | null; typeCode: string; summary: string; siteId: string; siteCode: string; step: number; roleCode: string; hours: number }

export interface HolderLoad { userId: string; name: string; count: number; oldestHours: number; oldestDocumentId: string; oldestNumber: string | null }

export interface TrailEvent { kind: string; step: number | null; actor: string | null; at: string; gapHours: number; side?: 'true' | 'false' | null }

export interface PaperState { holder: string | null; location: string | null; currentSiteId: string; currentSiteCode: string; updatedByName: string | null; updatedAt: string | null }

export interface MovementTargets { currentSiteId: string; currentSiteCode: string; items: { id: string; code: string; nameEn: string; nameAr: string }[] }

export interface AccessRequestOptions {
  roles: string[];
  types: { code: string; nameEn: string; nameAr: string }[];
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  capabilities: { key: string; area: string }[];
}

export type AccessRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface AccessRequestItem {
  id: string;
  status: AccessRequestStatus;
  reason: string;
  roleCodes: string[];
  typeCodes: string[];
  siteIds: string[];
  capabilityKeys: string[];
  decisionNote: string | null;
  granted: { roleCodes?: string[]; typeCodes: string[]; siteIds: string[]; capabilityKeys: string[] } | null;
  createdAt: string;
  decidedAt: string | null;
  decidedByName?: string | null;
  requester?: {
    id: string;
    publicId: string;
    fullName: string;
    email: string;
    jobTitle: string | null;
    hasAvatar: boolean;
    roleCodes: string[];
    siteIds: string[];
    siteCodes: string[];
    typeCodes: string[];
    departmentId: string | null;
    departmentNameEn: string | null;
    departmentNameAr: string | null;
  };
}

export interface BudgetLine {
  departmentId: string;
  departmentNameEn: string;
  departmentNameAr: string;
  docTypeId: string;
  typeCode: string;
  typeNameEn: string;
  typeNameAr: string;
  fiscalYear: number;
  currency: string;
  allocated: number;
  spent: number;
  consumed: number;
  remaining: number;
}

export interface CanvasNode {
  id: string;
  kind: string;
  label: string;
  icon: string;
  posX: number;
  posY: number;
  ownerKind: 'account' | 'role' | 'none';
  ownerUserId: string | null;
  ownerName?: string | null;
  ownerRole: string | null;
  stepNo: number | null;
  config: {[key: string]: unknown};
  /** A true/false condition on the node, evaluated on the paper. */
  condition: {[key: string]: unknown} | null;
  /**
   * For an approval node, who the rules say can hold this stage: the role, and any people granted it
   * by name. Read-only; the board links to the rule that grants it instead of granting it here.
   */
  stageGrant?: { stepId: string; roleCode: string | null; personIds: string[]; personNames: string[] } | null;
}

export interface CanvasEdge {
  from: string;
  to: string;
  /** Which side of a true/false node this link carries. */
  branch: 'true' | 'false' | null;
}

export interface Canvas {
  id: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}
