import { DocumentStatus, type AttachmentSlot, type DocumentStatusEntry, type FormField, type SignaturePlacement, type StagePermissions } from "./DocumentAndIdentityTypes";
import type { Department } from "./DocumentDetailTypes";

export interface ChatMessage {
  id: string;
  documentId: string;
  authorId: string;
  authorName: string;
  authorPublicId?: string;
  authorHasAvatar?: boolean;
  body: string;
  attachmentId: string | null;
  attachmentName: string | null;
  editedAt: string | null;
  hiddenAt: string | null;
  createdAt: string;
  mentions?: { id: string; name: string }[];
}

export interface DashboardSummary {
  byDepartment: { departmentId: string | null; nameEn: string; nameAr: string; count: number; amount: string }[];
  pendingByStage: { stepNo: number; roleCode: string; count: number }[];
  byTypeMonth: { month: string; typeCode: string; count: number }[];
  byMonth: { month: string; submitted: number; approved: number }[];
  returnedRate: { submitted: number; returned: number };
  /** Finished and accepted (approved or paid), all time. */
  accepted: number;
  avgApprovalByStage: { stepNo: number; roleCode: string; avgHours: number; count: number }[];
  avgDecisionHours: number | null;
}

export interface DmConversation {
  id: string;
  document_id: string | null;
  created_at: string;
  peer_id: string;
  peer_name: string;
  peer_public_id?: string;
  peer_has_avatar?: boolean;
  peer_roles: string[];
  document_number: string | null;
  last_body: string | null;
  last_sender_id: string | null;
  last_at: string | null;
  unread: number;
  /** This person's own view of the chat: pinned first, archived out of the default list. */
  pinned_at?: string | null;
  archived_at?: string | null;
}

export interface DmMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  created_at: string;
  /** The paper this message names, when it names one (his section 14). */
  document_id?: string | null;
  document_number?: string | null;
  document_summary?: string | null;
  /** A photo or document sent with the message. */
  attachment_id?: string | null;
  attachment_name?: string | null;
  attachment_mime?: string | null;
  attachment_size?: number | null;
  /** A sticker sent with the message (his section 14). */
  sticker_id?: string | null;
  sticker_label?: string | null;
}

export interface DmContact {
  id: string;
  full_name: string;
  public_id?: string;
  has_avatar?: boolean;
  email: string;
  roles: string[];
  site_ids: string[];
}

export interface DocumentFilterParams {
  q?: string;
  status?: string;
  type?: string;
  sort?: 'updated' | 'waiting';
  createdFrom?: string;
  createdTo?: string;
  amountMin?: string;
  amountMax?: string;
  currency?: string;
  creatorId?: string;
  handlerId?: string;
  siteId?: string;
}

export interface SavedFilterShare {
  id: string;
  subjectKind: 'user' | 'role' | 'site';
  subjectUserId: string | null;
  subjectUserName: string | null;
  subjectRole: string | null;
  subjectSiteId: string | null;
  subjectSiteCode: string | null;
  createdAt: string;
}

export interface SavedFilter {
  id: string;
  name: string;
  params: DocumentFilterParams;
  createdAt: string;
  updatedAt: string;
  /** True when the reader owns it; a shared filter is read-only for everyone else. */
  mine: boolean;
  ownerId: string;
  ownerName: string;
  /** Who the owner shared it with; only the owner is shown the list. */
  shares: SavedFilterShare[];
}

export interface AuditEntry {
  seq: number;
  actorName: string | null;
  actorEmail: string | null;
  entity: string;
  entityId: string | null;
  action: string;
  before: {[key: string]: unknown} | null;
  after: {[key: string]: unknown} | null;
  at: string;
  documentNumber: string | null;
}

export interface AdminStep {
  stepNo?: number;
  roleCode: string | null;
  assigneeUserId?: string | null;
  assigneeName?: string | null;
  resolver: 'creator_department_manager' | 'creator_factory_manager' | 'fixed_role';
  actionKind: 'approve' | 'receive_and_approve';
  /** Where a return taken at this stage sends the paper. */
  returnTo: 'creator' | 'accounts_admin';
  /** This stage needs the approver's signature. */
  requiresSignature: boolean;
  approvalQuorum?: number;
  /** Who may view/edit beyond the holder at this stage (#41). */
  stagePermissions?: StagePermissions;
}

export interface AdminDocType {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  creatorRoles: string[];
  enabled: boolean;
  minAttachments: number;
  formSchema: { amountRequired: boolean; fields: FormField[] };
  terminalState: typeof DocumentStatus.Approved | typeof DocumentStatus.AtPurchasing;
  steps: AdminStep[];
  /** Every approval of this type needs a signature, whatever each stage says. */
  requiresSignature: boolean;
  /** May someone who approved a stage also record the payment of this type? */
  allowSelfPayment: boolean;
  approvalFields: string[];
  attachmentSlots?: AttachmentSlot[];
  signaturePlacements?: SignaturePlacement[];
  /** The status list shown to everyone, in the order it is shown. */
  statuses: DocumentStatusEntry[];
  workflowId: string;
  inFlight: number;
  /** Demonstration content: a stand-in for trying the app, never one of the factory's own papers. */
  isDemo: boolean;
}

export interface AccessUser {
  id: string;
  publicId: string;
  fullName: string;
  email: string;
  roleCodes: string[];
  siteIds: string[];
  typeCodes: string[];
  createdAt: string;
  hasAvatar: boolean;
  departmentId: string | null;
}

export interface AccessOptions {
  types: { code: string; nameEn: string; nameAr: string }[];
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  departments: Department[];
}

export interface PaperPermissionKind {
  code: string;
  direction: 'site' | 'route';
  position: number;
}
