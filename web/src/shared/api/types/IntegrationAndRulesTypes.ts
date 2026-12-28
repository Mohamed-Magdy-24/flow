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
  /** Write-only: names with masked values (•••), never the stored header values. */
  headers: {[key: string]: string};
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
  before: {[key: string]: unknown} | null;
  after: {[key: string]: unknown} | null;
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
