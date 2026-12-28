/** Per-stage view/edit matrix beyond the holder (#41). */
export interface StagePermissions {
  viewRoleCodes: string[];
  editRoleCodes: string[];
  viewUserIds: string[];
  editUserIds: string[];
}

/** Document lifecycle statuses: the one place the wire literals live; compare against these members. */
export const DocumentStatus = {
  Draft: 'DRAFT', InReview: 'IN_REVIEW', AtPurchasing: 'AT_PURCHASING',
  ReturnedToAdmin: 'RETURNED_TO_ADMIN', Returned: 'RETURNED',
  Approved: 'APPROVED', Paid: 'PAID', Cancelled: 'CANCELLED',
} as const;
export type DocumentStatus = typeof DocumentStatus[keyof typeof DocumentStatus];


export interface Site {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  address: string | null;
  active: boolean;
}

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
  effective?: { [capabilityKey: string]: boolean };
  /** Whether this account may connect an account of its own, and how many connections it can use now. */
  integrations?: { canConnect: boolean; usable: number; sendable: number; sealingAvailable: boolean };
}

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

export interface AttachmentSlot {
  key: string;
  nameEn: string;
  nameAr: string;
  required: boolean;
}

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

export interface DocumentStatusEntry {
  code: string;
  kind: 'draft' | 'stage' | 'returned' | 'returned_to_admin' | 'at_purchasing' | 'approved' | 'paid' | 'cancelled';
  stepNo: number | null;
  nameEn: string | null;
  nameAr: string | null;
  seq: number;
}
