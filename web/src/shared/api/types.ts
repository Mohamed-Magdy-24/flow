export type DocumentStatus = 'DRAFT' | 'IN_REVIEW' | 'AT_PURCHASING' | 'RETURNED_TO_ADMIN' | 'RETURNED' | 'APPROVED' | 'PAID' | 'CANCELLED';

export interface Site {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  address: string | null;
  active: boolean;
}

/** One role from the catalogue (migration 091): identity, names and the flags that carry its semantics. */
export interface RoleDetail {
  code: string;
  nameEn: string;
  nameAr: string;
  isSystem: boolean;
  allSites: boolean;
  siteWideView: boolean;
  topApprover: boolean;
  adminGrantOnly: boolean;
  signupOffered: boolean;
  claimScope: 'none' | 'global' | 'factory' | 'department';
}

/** A catalogue row as the roles screen reads it: the detail plus bundle and holder count. */
export interface RoleRecord extends RoleDetail {
  id: string;
  active: boolean;
  isDefault: boolean;
  sortOrder: number;
  capabilities: string[];
  holderCount: number;
}

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  publicId: string;
  hasAvatar: boolean;
  jobTitle: string | null;
  phone: string | null;
  typeCodes: string[];
  locale: 'en' | 'ar';
  /** The look this account picked in settings; the app applies it to every page. */
  theme: 'light' | 'dark' | 'reference';
  /** The accent worn with that look; it remaps only the accent roles. */
  accent: 'steel' | 'cobalt' | 'clay';
  roles: string[];
  sites: { id: string; code: string; nameEn: string; nameAr: string; isDefault: boolean }[];
  /** Role codes allowed per action, from the server (single source of truth for button and link visibility). */
  actions?: { dashboards: string[]; [action: string]: string[] };
  /** Role codes and the nine-stage approval order, served by the API so the web never hardcodes them. */
  catalog?: {
    roles: string[];
    /** The role catalogue as data: names and flags per role, so screens never hardcode a role list. */
    roleDetails?: RoleDetail[];
    stageRoles: string[];
    capabilities?: { key: string; area: string; roles: string[]; description: string; enforced: boolean; everyone?: boolean }[];
  };
  /** What the account may do after per-user overrides, by action name. */
  effective?: Record<string, boolean>;
  /** Whether this account may connect an account of its own, and how many connections it can use now. */
  integrations?: { canConnect: boolean; usable: number; sendable: number; sealingAvailable: boolean };
}

/** A field as the paper carries it: its own labels in both languages, never a bare key. */
export interface FieldDefinition {
  key: string;
  labelKey: string;
  labelEn: string | null;
  labelAr: string | null;
  type: 'text' | 'longtext' | 'number' | 'date' | 'select';
  options: string[];
  /** A field a system outside Flow writes, never the person filling the form. */
  reference?: boolean;
}

export interface FormField {
  key: string;
  type: 'text' | 'longtext' | 'number' | 'date' | 'select';
  required: boolean;
  /** Present for seeded fields; a field added on the canvas carries its own labels instead. */
  labelKey?: string;
  labelEn?: string;
  labelAr?: string;
  options?: string[];
  maxLength?: number;
  /** Declared as written by a system outside Flow, so it is never part of what an approver fills in. */
  reference?: boolean;
}

/** A named place for a file on a paper type; a required slot must carry a file before submit. */
export interface AttachmentSlot {
  key: string;
  nameEn: string;
  nameAr: string;
  required: boolean;
}

/**
 * One of the signatures this account keeps. A person may hold several and choose which one is
 * active; approvals always carry the active one. Only the extracted signature is stored —
 * never the photograph it was taken from.
 */
export interface MySignature {
  id: string;
  /** The person's own name for it ("Formal", "Quick"); the server names an unnamed one. */
  label: string;
  /** Stored signatures are always the extracted PNG; a photograph is never stored. */
  mime: 'image/png';
  sizeBytes: number;
  /** True for the one signature approvals currently use. At most one per account. */
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Where a signature prints on a type's form: per role or per named person, at a place on the form. */
export interface SignaturePlacement {
  subjectKind: 'role' | 'person';
  roleCode: string | null;
  userId: string | null;
  anchor: string;
}

export interface DocumentType {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  formSchema: { amountRequired: boolean; fields: FormField[] };
  minAttachments?: number;
  attachmentSlots?: AttachmentSlot[];
  signaturePlacements?: SignaturePlacement[];
}

export interface DocumentListItem {
  /** The type's own name in both languages, so a list never shows a bare code. */
  typeNameEn?: string;
  typeNameAr?: string;
  id: string;
  onBehalf?: boolean;
  number: string | null;
  typeCode: string;
  summary: string;
  amount: string | null;
  currency: string | null;
  status: DocumentStatus;
  currentStep: number | null;
  stepRole: string | null;
  stepTotal: number | null;
  stepSlaHours: number | null;
  stepAssignedAt: string | null;
  /** The date the paper stands under now, when it has one. */
  deadlineDueAt: string | null;
  version: number;
  updatedAt: string;
  siteCode: string;
  creatorName: string;
  /** The keys this row was not given, by name. */
  fieldsLeftOut?: string[];
  creatorPublicId?: string;
  creatorUserId?: string;
  creatorHasAvatar?: boolean;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** One entry in a document type's status list, as the CFO or GM defined it. */
export interface DocumentStatusEntry {
  code: string;
  kind: 'draft' | 'stage' | 'returned' | 'returned_to_admin' | 'at_purchasing' | 'approved' | 'paid' | 'cancelled';
  stepNo: number | null;
  nameEn: string | null;
  nameAr: string | null;
  seq: number;
}

/** The paper original going from one factory to another, and the receipt at the other end. */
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

/** Where the paper leaves a node of its cycle canvas: done, waiting here, ahead, or passed by a branch. */
export type CycleNodeState = 'completed' | 'current' | 'upcoming' | 'not_taken' | 'returned';
export type CycleEdgeState = 'taken' | 'current' | 'upcoming' | 'not_taken';

export interface CycleGraphNode {
  id: string;
  kind: string;
  label: string;
  icon: string;
  posX: number;
  posY: number;
  ownerKind: string;
  ownerName: string | null;
  ownerRole: string | null;
  stepNo: number | null;
  condition: { field: string; op: string } | null;
  requiresSignature: boolean;
  state: CycleNodeState;
}

export interface CycleGraphEdge {
  from: string;
  to: string;
  branch: 'true' | 'false' | null;
  state: CycleEdgeState;
}

/** The saved cycle canvas as drawn, with this paper's live place on it. */
export interface CycleGraph {
  nodes: CycleGraphNode[];
  edges: CycleGraphEdge[];
  takenBranchByNode: Record<string, 'true' | 'false'>;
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
  amount: string | null;
  currency: string | null;
  payload: Record<string, unknown>;
  /** The codes a system outside Flow wrote onto this paper, and the fields still waiting for one. */
  references: DocumentReference[];
  /** What systems did to the paper, for the timeline. Never among the decisions. */
  systemEvents: DocumentSystemEvent[];
  /** The field keys this reader was not given, by name: the paper says what it left out. */
  fieldsLeftOut?: string[];
  version: number;
  revision: number;
  returnedComment: string | null;
  actions: { approve: boolean; receive: boolean; return: boolean; relay: boolean; edit: boolean; submit: boolean; withdraw: boolean; purchase: boolean; pay: boolean; cancel: boolean; delete?: boolean; forward?: boolean; reassign?: boolean; exportPdf?: boolean; print?: boolean; chat?: boolean };
  payment: { reference: string; note: string | null; paidBy: string; paidByName: string; paidAt: string } | null;
  onBehalfOfName: string | null;
  /** The date the paper stands under: a return deadline while it is back with its writer, a stage deadline while it waits. */
  deadline: { kind: 'resubmit' | 'step'; stepNo: number | null; dueAt: string; hoursLeft: number; overdue: boolean } | null;
  pendingHolders: { id: string; name: string; onBehalfOfName?: string }[];
  /** True when the stage is open to someone a rule granted it to, so the line says so. */
  pendingHoldersOpen?: boolean;
  /** Only present for accounts holding paper tracking. */
  where?: { step: number; roleCode: string; since: string; hours: number; holders: { id: string; name: string; onBehalfOfName?: string }[] } | null;
  steps: { step_no: number; revision: number; decision: string | null; comment: string | null; decided_at: string | null; assignee_name: string | null; on_behalf_name: string | null; signed?: boolean; signed_at?: string | null; signer_name?: string | null; signer_public_id?: string | null; signer_role_code?: string | null; branch_side?: 'true' | 'false' | null }[];
  handover: { step_no: number | null; kind: string; handed_over_at: string; reason: string | null; actor_name: string }[];
  cycleGraph?: CycleGraph;
  workflowSteps: { stepNo: number; roleCode: string | null; assigneeUserId?: string | null; assigneeName?: string | null; returnTo?: 'creator' | 'accounts_admin'; requiresSignature?: boolean; actionKind?: string; subflowTypeCode?: string | null; subflowLabel?: string | null }[];
  /** The type's status list, in the order everyone reads it. */
  statuses: DocumentStatusEntry[];
  /** The entry from that list the document stands at now. */
  currentStatus: DocumentStatusEntry | null;
  /** The stage the document waits on needs the approver's signature. */
  signatureRequired: boolean;
  /** True when this account has its own signature on file; an approval applies it automatically. */
  signatureOnFile: boolean;
}

/** One person's receipt for opening a paper: who, the first and last time, and how often. */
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
    typeCodes?: string[]; excerpt?: string; hours?: number;  step?: number; note?: string; title?: string; from?: string; reason?: string;
    /** A deadline a notice points at, and the cycle a creation notice describes. */
    dueAt?: string; kind?: string; code?: string; name?: string; number?: string; steps?: number };
  readAt: string | null;
  createdAt: string;
}

export interface UserWithSites {
  id: string;
  fullName: string;
  email: string;
  siteIds: string[];
  roleCodes: string[];
  departmentId: string | null;
  status?: string;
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
}

/** A department: the unit a paper is routed by, and the manager a stage resolves to. */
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
}

export interface DashboardSummary {
  byDepartment: { departmentId: string | null; nameEn: string; nameAr: string; count: number; amount: string }[];
  pendingByStage: { stepNo: number; roleCode: string; count: number }[];
  byTypeMonth: { month: string; typeCode: string; count: number }[];
  byMonth: { month: string; submitted: number; approved: number }[];
  returnedRate: { submitted: number; returned: number };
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
}

export interface DmMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  body: string;
  created_at: string;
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

/** The document-list filter vocabulary, shared by the list URL and a saved filter. */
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
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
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
  terminalState: 'APPROVED' | 'AT_PURCHASING';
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

/** A paper right is held at one factory, or on the route from one factory to another. */
export interface PaperPermissionKind {
  code: string;
  direction: 'site' | 'route';
  position: number;
}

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

/** One copy of a paper taken out of the system: a soft copy on screen, or a hard copy from the browser. */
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

export interface StuckDocument { id: string; number: string | null; typeCode: string; summary: string; siteId: string; siteCode: string; step: number; roleCode: string; hours: number }
export interface HolderLoad { userId: string; name: string; count: number; oldestHours: number; oldestDocumentId: string; oldestNumber: string | null }
export interface TrailEvent { kind: string; step: number | null; actor: string | null; at: string; gapHours: number; side?: 'true' | 'false' | null }
/** Where the paper original is: the factory it is in now, and who recorded holding it. */
export interface PaperState { holder: string | null; location: string | null; currentSiteId: string; currentSiteCode: string; updatedByName: string | null; updatedAt: string | null }
/** The factories the paper can be sent on to from where it is now. */
export interface MovementTargets { currentSiteId: string; currentSiteCode: string; items: { id: string; code: string; nameEn: string; nameAr: string }[] }

export interface AccessRequestOptions {
  roles: string[];
  types: { code: string; nameEn: string; nameAr: string }[];
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  capabilities: { key: string; area: string }[];
}

export interface AccessRequestItem {
  id: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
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

/** One department's budget for one document type in one fiscal year. */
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

/** A node on a canvas: a card with a kind, a label, a position and an owner. */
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
  config: Record<string, unknown>;
  /** A true/false condition on the node, evaluated on the paper. */
  condition: Record<string, unknown> | null;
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

/** A cycle with its canvas: the paper's route through people. */
export interface CycleCanvas extends Canvas {
  code: string;
  name: string;
  /** The cycle's name in both languages, resolved from the document type it runs. */
  nameEn: string;
  nameAr: string;
  terminalState: string;
  stepCount: number;
  /** The document type this cycle runs, or null for a superseded version. */
  docTypeCode: string | null;
  inUse: boolean;
}

/** One money figure per currency: adding currencies together would be a number nobody can spend. */
export interface PersonMoney {
  currency: string;
  raised: number;
  withdrawn: number;
  paid: number;
  purchasing: number;
}

export interface PersonPaperCounts {
  raised: number;
  withdrawn: number;
  paid: number;
  purchasing: number;
  withoutAmount: number;
}

/** What one person did with the papers they raised, as the monitoring screen shows it. */
export interface PersonMonitoring {
  userId: string;
  publicId: string;
  fullName: string;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  siteCodes: string[];
  counts: PersonPaperCounts;
  money: PersonMoney[];
  waitingOnThem: number;
  avgDecisionHours: number | null;
  byType: { docTypeId: string; code: string; nameEn: string; nameAr: string; counts: PersonPaperCounts; money: PersonMoney[] }[];
}

export interface ConfigTransferCounts {
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
}

export type ConfigTransferEntity = 'factory' | 'department' | 'cycle' | 'document_type' | 'account' | 'access' | 'budget';

/** What one configuration import would change (dry run) or did change. */
export interface ConfigTransferReport {
  /** The history row for this transfer; null for a dry run that would change nothing. */
  transferId: string | null;
  dryRun: boolean;
  checksum: string;
  counts: Record<ConfigTransferEntity, ConfigTransferCounts>;
  changes: { entity: ConfigTransferEntity; key: string; action: string; detail?: Record<string, unknown> }[];
  warnings: string[];
  accountsNeedingPassword: string[];
}

export interface ConfigTransferRow {
  id: string;
  kind: 'export' | 'import';
  formatVersion: number;
  status: 'applied' | 'preview' | 'failed';
  checksum: string;
  summary: unknown;
  error: string | null;
  actorName: string | null;
  at: string;}

/** One paper linked to another, with the state that decides whether the child may move. */
export interface DocumentLinkItem {
  required: boolean;
  nodeLabel: string | null;
  branch: 'true' | 'false' | null;
}

export interface DocumentTree {
  parents: (DocumentLinkItem & { parentId: string; parentNumber: string | null; parentNavCode: string | null; parentStatus: DocumentStatus; parentSummary: string })[];
  children: (DocumentLinkItem & { childId: string; childNumber: string | null; childNavCode: string | null; childStatus: DocumentStatus; childSummary: string })[];
}

/**
 * A connection to an outside system. It belongs to the person who made it: `mine` says whether this
 * account is that person, and `sharedWithMe` says who shared it when it is somebody else's.
 */
export interface Integration {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  siteId: string | null;
  siteNameEn: string | null;
  siteNameAr: string | null;
  enabled: boolean;
  mine: boolean;
  owner: { id: string | null; name: string | null };
  sharedWithMe: { shareId: string; subject: 'user' | 'role' | 'site'; subjectLabel: string | null; sharedBy: { id: string; name: string } } | null;
  health: 'unknown' | 'healthy' | 'unhealthy';
  healthCheckedAt: string | null;
  healthError: string | null;
  outboundEndpoints: number;
  sendableEndpoints: number;
  tokens: number;
  mappings: number;
  revokedAt: string | null;
  revokedReason: string | null;
}

/** One share of a connection: a person, a role, or a factory. */
export interface IntegrationShare {
  id: string;
  subjectKind: 'user' | 'role' | 'site';
  userId: string | null;
  userName: string | null;
  role: string | null;
  siteId: string | null;
  siteNameEn: string | null;
  siteNameAr: string | null;
  sharedByUserId: string;
  sharedByName: string;
  note: string | null;
  createdAt: string;
  revokedAt: string | null;
}

export interface IntegrationEndpoint {
  id: string;
  direction: 'inbound' | 'outbound';
  url: string | null;
  method: string;
  headers: Record<string, string>;
  bodyTemplate: string | null;
  timeoutMs: number;
  hasSecret: boolean;
  cycleNodeId: string | null;
}

/**
 * One connection in full. The fields of a summary, plus the contents — but only for the person whose
 * connection it is: anybody else, an administrator included, gets `full: false` and empty contents.
 */
export interface IntegrationDetail {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  siteId: string | null;
  siteNameEn: string | null;
  siteNameAr: string | null;
  enabled: boolean;
  mine: boolean;
  owner: { id: string | null; name: string | null };
  sharedWithMe: Integration['sharedWithMe'];
  health: Integration['health'];
  healthCheckedAt: string | null;
  healthError: string | null;
  outboundEndpoints: number;
  sendableEndpoints: number;
  revokedAt: string | null;
  revokedReason: string | null;
  /** True only for the person whose connection it is. */
  full: boolean;
  endpoints: IntegrationEndpoint[];
  shares: IntegrationShare[];
  tokens: { id: string; label: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null }[];
  mappings: {
    id: string;
    targetKind: 'create_document' | 'change_status' | 'push_document';
    typeCode: string | null;
    siteId: string | null;
    statusCode: string | null;
    createdByUserId: string | null;
    idempotencyField: string;
    requiredFields: string[];
    fieldMap: Record<string, string>;
    /** A push rule: the status a paper must reach, the field its code is written to, and where it goes. */
    triggerStatusCode?: string | null;
    referenceField?: string | null;
    sourceId?: string | null;
    targetEntitySet?: string | null;
    codeResponseField?: string | null;
    updateMethod?: 'PATCH' | 'MERGE' | 'PUT' | null;
  }[];
}

/**
 * Where an outside system lives, described as data: the address, the entity set, the key, the filter.
 * Nothing about the other system is built in, so a different installation is a different row here.
 */
export interface IntegrationSource {
  id: string;
  kind: string;
  name: string;
  serviceUrl: string;
  entitySet: string;
  filter: string | null;
  selectFields: string | null;
  orderBy: string | null;
  top: number;
  keyField: string;
  headers: Record<string, string>;
  authMode: 'none' | 'bearer' | 'basic' | 'ntlm';
  authUsername: string | null;
  authDomain: string | null;
  archiveTitleField: string | null;
  archiveDateField: string | null;
  archiveTypeField: string | null;
  hasSecret: boolean;
  /** The outbound-address policy's word on this source: a LAN or plain-http address, or a refused one. */
  urlWarning: string | null;
}

/** A code a system outside Flow wrote onto a paper, and what became of the push that should have brought one. */
export interface DocumentReference {
  fieldKey: string;
  labelKey: string;
  labelEn: string | null;
  labelAr: string | null;
  value: string | null;
  writtenAt: string | null;
  connection: { code: string | null; nameEn: string | null; nameAr: string | null } | null;
  /** Null once a code has arrived. Otherwise the last push, so the paper can say it is waiting. */
  push: { state: string; error: string | null; at: string; connection?: { code: string | null; nameEn: string | null; nameAr: string | null } | null } | null;
}

/** What a system did to a paper. Kept apart from the steps: it is not a decision. */
export interface DocumentSystemEvent {
  kind: string;
  fieldKey: string | null;
  value: string | null;
  connectionCode: string | null;
  connectionNameEn: string | null;
  connectionNameAr: string | null;
  at: string;
}

export interface IntegrationCall {
  id: string;
  integrationId: string | null;
  connectionCode: string | null;
  /** Who used the connection, and whose connection it was: the line an auditor asks for. */
  actor: { id: string | null; name: string | null };
  owner: { id: string | null; name: string | null };
  viaShareId: string | null;
  mine: boolean;
  direction: 'inbound' | 'outbound';
  event: string | null;
  endpointUrl: string | null;
  documentId: string | null;
  idempotencyKey: string | null;
  request: unknown;
  responseStatus: number | null;
  /** What the other side answered, for the connection's owner only. */
  responseBody: string | null;
  latencyMs: number | null;
  attempt: number;
  state: 'pending' | 'delivered' | 'failed' | 'dead';
  error: string | null;
  createdAt: string;
}

/** A rule as the rules screen reads it: who, what, on what, when, and allow or deny. */
export interface AccessRule {
  id: string;
  code: string;
  subject: { kind: 'person' | 'role' | 'department' | 'factory' | 'everyone'; userId: string | null; roleCode: string | null; siteId: string | null; departmentId: string | null };
  action: string;
  verb: string;
  resource: { kind: string; siteId: string | null; departmentId: string | null; documentTypeId: string | null; stepId: string | null; paperId: string | null; name: string | null; counterpartSiteId: string | null };
  condition: unknown;
  effect: 'allow' | 'deny';
  hardDeny: boolean;
  priority: number;
  expiresAt: string | null;
  origin: 'generated' | 'manual';
  note: string | null;
}

export interface RuleActionOption {
  code: string;
  verb: string;
  area: string;
  description: string;
}

export interface RuleHistoryEntry {
  at: string;
  actorName: string | null;
  action: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

export interface RuleExplanationRow {
  code: string;
  effect: 'allow' | 'deny';
  subject: AccessRule['subject'];
  action: string;
  resource: AccessRule['resource'];
  condition: unknown;
  expiresAt: string | null;
  origin: string;
  note: string | null;
  decided: boolean;
  hardDeny: boolean;
}

export interface WhyRow {
  action: string;
  verb: string;
  allowed: boolean;
  reason: 'rule' | 'hard-deny' | 'no-matching-rule';
  decidedBy: string | null;
  rules: RuleExplanationRow[];
  expired: string[];
}

export interface WhyAnswer {
  person: { id: string; name: string; roles: string[] };
  paper: { id: string; number: string | null; typeCode: string; siteCode: string } | null;
  rows: WhyRow[];
}

export interface PersonAccessRow {
  action: string;
  verb: string;
  allowed: boolean;
  ruleCode: string | null;
  hardDeny: boolean;
}

export interface PersonAccess {
  person: { id: string; name: string; roles: string[]; siteCodes: string[] };
  rows: PersonAccessRow[];
}

/** What the rules screen sends to create or change a rule. */
export interface RuleBody {
  subject: { kind: AccessRule['subject']['kind']; userId?: string | null; roleCode?: string | null; siteId?: string | null; departmentId?: string | null };
  action: string;
  resource: { kind: string; siteId?: string | null; departmentId?: string | null; documentTypeId?: string | null; stepId?: string | null; paperId?: string | null; name?: string | null; counterpartSiteId?: string | null };
  condition?: RuleCondition | null;
  effect: 'allow' | 'deny';
  hardDeny?: boolean;
  priority?: number;
  expiresAt?: string | null;
  note?: string | null;
}

export type RuleCondition =
  | { fact: string; op: string; value?: string | number | (string | number)[] }
  | { all: RuleCondition[] }
  | { any: RuleCondition[] };

// ---------------------------------------------------------------- automations

export interface AutomationTrigger {
  type: string;
  labelEn: string;
  labelAr: string;
}

export interface AutomationHealth {
  ok: boolean;
  issues: { code: string; detail: string }[];
}

export interface AutomationStats {
  runs24h: number;
  failed24h: number;
  deadSteps: number;
  lastRunAt: string | null;
  lastRunStatus: string | null;
}

export interface AutomationWorkflow {
  id: string;
  nameEn: string;
  nameAr: string;
  siteId: string | null;
  ownerUserId: string;
  actingUserId: string;
  status: 'draft' | 'live' | 'paused';
  currentVersionId: string | null;
  createdAt: string;
  updatedAt: string;
  version: { id: string; versionNo: number; publishedAt: string | null } | null;
  trigger: AutomationTrigger | null;
  health: AutomationHealth;
  stats: AutomationStats;
}

export interface AutomationDefinitionNode {
  id: string;
  kind: 'trigger' | 'condition' | 'action' | 'wait' | 'loop' | 'end';
  labelEn: string;
  labelAr: string;
  x: number;
  y: number;
  config: Record<string, unknown>;
}

export interface AutomationDefinitionEdge {
  from: string;
  to: string;
  when: 'true' | 'false' | 'body' | 'done' | null;
}

export interface AutomationDefinition {
  version: number;
  nodes: AutomationDefinitionNode[];
  edges: AutomationDefinitionEdge[];
}

export interface AutomationVersionSummary {
  id: string;
  versionNo: number;
  status: 'draft' | 'published' | 'superseded';
  createdAt: string;
  publishedAt: string | null;
  publishedBy: string | null;
}

export interface AutomationToken {
  id: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface AutomationWorkflowDetail extends Omit<AutomationWorkflow, 'version' | 'trigger'> {
  versions: AutomationVersionSummary[];
  current: { id: string; versionNo: number; definition: AutomationDefinition } | null;
  draft: { id: string; versionNo: number; definition: AutomationDefinition } | null;
  tokens: AutomationToken[];
}

export interface AutomationRun {
  id: string;
  workflowId: string;
  versionId: string;
  eventId: string;
  documentId: string | null;
  status: 'queued' | 'running' | 'waiting' | 'succeeded' | 'failed' | 'cancelled';
  cursor: { next?: string | null; stack?: { node: string; index: number; count: number }[]; vars?: Record<string, unknown> };
  depth: number;
  parentRunId: string | null;
  cancelRequestedAt: string | null;
  cancelledBy: string | null;
  versionNo: number | null;
  documentNumber: string | null;
  paperCount: number;
  error: string | null;
  reasonCode: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
}

export interface AutomationAttempt {
  id: string;
  stepId: string;
  attemptNo: number;
  outcome: 'succeeded' | 'failed' | 'timeout' | 'refused';
  request: unknown;
  responseStatus: number | null;
  responseBody: string | null;
  error: string | null;
  reasonCode: string | null;
  /** What the body left out, by name: a hidden field makes a smaller body, and the record says which. */
  droppedFields: string[];
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
}

export interface AutomationStep {
  id: string;
  runId: string;
  nodeId: string;
  nodeKind: string;
  loopIndex: number;
  seq: number;
  status: 'pending' | 'running' | 'waiting' | 'succeeded' | 'failed' | 'dead' | 'skipped' | 'cancelled';
  attempt: number;
  nextAttemptAt: string | null;
  idempotencyKey: string;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  error: string | null;
  reasonCode: string | null;
  waitUntil: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  attempts: AutomationAttempt[];
}

export interface AutomationRunDetail {
  run: AutomationRun;
  workflow: { id: string; nameEn: string; nameAr: string; actingUserId: string; ownerUserId: string } | null;
  version: { id: string; versionNo: number; definition: AutomationDefinition } | null;
  event: { id: string; type: string; documentId: string | null; payload: unknown; occurredAt: string } | null;
  steps: AutomationStep[];
  document: { id: string; number: string | null } | null;
  cancelledByName: string | null;
  actorName: string | null;
}

export interface AutomationOverview {
  workflows: number;
  live: number;
  runs24h: number;
  failed24h: number;
  deadSteps: number;
}

export interface AutomationDelivery {
  eventId: string;
  type: string;
  outcome: 'run' | 'filtered' | 'failed';
  reasonCode: string | null;
  runId: string | null;
  at: string;
}

/** One factory's ETA identity, as the server reports it. The client secret is never in this shape. */
export interface EtaProfile {
  configured: boolean;
  siteId: string;
  rin?: string;
  name?: string;
  activityCode?: string;
  branchId?: string;
  serialPrefix?: string | null;
  address?: {
    country: string;
    governate: string;
    regionCity: string;
    street: string;
    buildingNumber: string;
    postalCode: string | null;
    floor: string | null;
    room: string | null;
    landmark: string | null;
    additionalInformation: string | null;
  };
  environment?: 'preproduction' | 'production';
  clientId?: string | null;
  hasClientSecret?: boolean;
  verificationUrlTemplate?: string | null;
  updatedAt?: string;
}

export interface EtaTaxCode {
  code: string;
  subtype: string;
  nameEn: string;
  nameAr: string;
  rate: string;
  active: boolean;
}

export interface EtaReceiver {
  type: 'B' | 'P' | 'F';
  id: string;
  name: string;
  address: {
    country: string;
    governate: string;
    regionCity: string;
    street: string;
    buildingNumber: string;
    postalCode?: string | null;
    floor?: string | null;
    room?: string | null;
    landmark?: string | null;
    additionalInformation?: string | null;
  };
}

export interface EtaLine {
  lineNo: number;
  description: string;
  itemType: 'EGS' | 'GS1';
  itemCode: string;
  unitType: string;
  quantity: string;
  unitPrice: string;
  discountRate: string | null;
  discountAmount: string | null;
  taxCode: string;
  taxSubtype: string;
  taxRate: string;
  fixedTaxAmount: string | null;
  internalCode: string | null;
}

export interface EtaInvoiceState {
  paper: { id: string; siteId: string; number: string | null; status: string; amount: string | null; summary: string; creatorId: string };
  profileConfigured: boolean;
  receiver: {
    receiverType: 'B' | 'P' | 'F';
    receiverId: string;
    receiverName: string;
    country: string;
    governate: string;
    regionCity: string;
    street: string;
    buildingNumber: string;
    postalCode: string | null;
    floor: string | null;
    room: string | null;
    landmark: string | null;
    additionalInformation: string | null;
    paymentTerms: string | null;
    invoiceDate: string;
  } | null;
  lines: EtaLine[];
  document: {
    internalUuid: string;
    status: 'generated' | 'signed' | 'submitted' | 'accepted' | 'rejected' | 'invalid' | 'failed';
    environment: 'preproduction' | 'production';
    canonicalHash: string | null;
    signed: boolean;
    etaUuid: string | null;
    etaLongId: string | null;
    submissionUuid: string | null;
    generatedAt: string;
    signedAt: string | null;
    submittedAt: string | null;
    payload: unknown;
    qr: { status: 'pending'; code: 'awaiting-eta-uuid' | 'no-template' | 'template-invalid' | 'awaiting-long-id'; reason: string } | { status: 'ready'; value: string; encoding: 'url' };
  } | null;
}

export interface EtaSubmission {
  attempt: number;
  environment: 'preproduction' | 'production';
  httpStatus: number | null;
  outcome: 'accepted' | 'rejected' | 'failed';
  submissionUuid: string | null;
  etaUuid: string | null;
  longId: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  correlationId: string | null;
  requestedAt: string;
}

export interface SourceTestResult {
  ok: boolean;
  diagnosis: 'ok' | 'auth' | 'not_found' | 'tls' | 'unreachable' | 'http' | 'not_odata';
  status: number;
  latencyMs: number;
  message: string;
}

export interface NavArchiveSource {
  integrationId: string;
  sourceId: string;
  name: string;
  entitySet: string;
  authMode: string;
  connectionNameEn: string;
  connectionNameAr: string;
  mine: boolean;
  ownerName: string | null;
  siteId: string | null;
  siteNameEn: string | null;
  siteNameAr: string | null;
}

export interface NavModule extends NavArchiveSource {
  writable: boolean;
}

export interface NavModuleRecord {
  key: string;
  fields: Record<string, string>;
}

export interface NavArchivePaper {
  key: string;
  title: string;
  date: string | null;
  type: string;
  fields: Record<string, string>;
}

export interface PortalConnection {
  id: string;
  environment: 'preproduction' | 'production';
  username: string;
  companyName: string | null;
  taxRegistrationNo: string | null;
  siteId: string | null;
  lastCheckedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface PortalPaper {
  uuid: string;
  internalId: string | null;
  type: string | null;
  status: string | null;
  issueDate: string | null;
  receiverName: string | null;
  totalAmount: string | null;
  currency: string | null;
}
