import type { DocumentStatus } from "./DocumentAndIdentityTypes";
import type { Canvas } from "./PaperRightsAndArchiveTypes";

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

export type ConfigTransferEntity = 'factory' | 'department' | 'cycle' | 'document_type' | 'account' | 'access' | 'budget' | 'archive_policy' | 'automation' | 'eta_tax_code' | 'role' | 'paper_permission' | 'delegation' | 'access_rule' | 'recurring_paper' | 'saved_filter' | 'outbound_destination' | 'sod_rule' | 'notification_prefs' | 'department_manager';


export interface ConfigTransferReport {
  /** The history row for this transfer; null for a dry run that would change nothing. */
  transferId: string | null;
  dryRun: boolean;
  checksum: string;
  counts: { [K in ConfigTransferEntity]: ConfigTransferCounts };
  changes: { entity: ConfigTransferEntity; key: string; action: string; detail?: {[key: string]: unknown} }[];
  warnings: string[];
  accountsNeedingPassword: string[];
}

/** Config-transfer row statuses: the one place the wire literals live. */
export const ConfigTransferStatus = { Applied: 'applied', Preview: 'preview', Failed: 'failed' } as const;
export type ConfigTransferStatus = typeof ConfigTransferStatus[keyof typeof ConfigTransferStatus];

export interface ConfigTransferRow {
  id: string;
  kind: 'export' | 'import';
  formatVersion: number;
  status: ConfigTransferStatus;
  checksum: string;
  summary: unknown;
  error: string | null;
  actorName: string | null;
  at: string;}

export interface DocumentLinkItem {
  required: boolean;
  nodeLabel: string | null;
  branch: 'true' | 'false' | null;
}

export interface DocumentTree {
  parents: (DocumentLinkItem & { parentId: string; parentNumber: string | null; parentNavCode: string | null; parentStatus: DocumentStatus; parentSummary: string })[];
  children: (DocumentLinkItem & { childId: string; childNumber: string | null; childNavCode: string | null; childStatus: DocumentStatus; childSummary: string })[];
}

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
  /** Write-only: names with masked values (•••), never the stored header values. */
  headers: {[key: string]: string};
  bodyTemplate: string | null;
  timeoutMs: number;
  hasSecret: boolean;
  cycleNodeId: string | null;
}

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
    fieldMap: {[key: string]: string};
    /** A push rule: the status a paper must reach, the field its code is written to, and where it goes. */
    triggerStatusCode?: string | null;
    referenceField?: string | null;
    sourceId?: string | null;
    targetEntitySet?: string | null;
    codeResponseField?: string | null;
    updateMethod?: 'PATCH' | 'MERGE' | 'PUT' | null;
  }[];
}
