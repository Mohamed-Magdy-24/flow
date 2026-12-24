import type { FastifyRequest } from 'fastify';
import type { Principal } from '../../domain/authorization.js';
import type { AppConfig } from '../../config/env.js';
import type { AuthService } from '../../application/auth-service.js';
import type { DocumentLifecycleService } from '../../application/document-lifecycle-service.js';
import type { DocumentActionsService } from '../../application/document-actions-service.js';
import type { DocumentReadService } from '../../application/document-read-service.js';
import type { SiteService } from '../../application/site-service.js';
import type { RoleService } from '../../application/role-service.js';
import type { AttachmentService } from '../../application/attachment-service.js';
import type { ArchiveService } from '../../application/archive-service.js';
import type { ChatService } from '../../application/chat-service.js';
import type { DelegationService } from '../../application/delegation-service.js';
import type { DmService } from '../../application/dm-service.js';
import type { SlaService } from '../../application/sla-service.js';
import type { DeadlineService } from '../../application/deadline-service.js';
import type { RetentionService } from '../../application/retention-service.js';
import type { TrackingService } from '../../application/tracking-service.js';
import type { PushService } from '../../application/push-service.js';
import type { DashboardService } from '../../application/dashboard-service.js';
import type { AccountService } from '../../application/account-service.js';
import type { AccessRequestService } from '../../application/access-request-service.js';
import type { ODataSourceService } from '../../application/odata-source-service.js';
import type { PaperPushService } from '../../application/paper-push-service.js';
import type { DocumentAdminService } from '../../application/document-admin-service.js';
import type { BudgetService } from '../../application/budget-service.js';
import type { PaperPermissionService } from '../../application/paper-permission-service.js';
import type { RulesService } from '../../application/rules-service.js';
import type { PrintService } from '../../application/print-service.js';
import type { DocumentLinkService } from '../../application/document-link-service.js';
import type { CanvasService } from '../../application/canvas-service.js';
import type { PdfFormService } from '../../application/pdf-form-service.js';
import type { IntegrationService } from '../../application/integration-service.js';
import type { AutomationService } from '../../application/automation-service.js';
import type { AutomationEngine } from '../../application/automation-engine.js';
import type { AutomationEvents } from '../../application/automation-events.js';
import type { EtaSettingsService } from '../../application/eta-settings-service.js';
import type { EtaInvoiceService } from '../../application/eta-invoice-service.js';
import type { EtaSigningService } from '../../application/eta-signing-service.js';
import type { EtaSubmissionService } from '../../application/eta-submission-service.js';
import type { PortalService } from '../../application/portal-service.js';
import type { SavedFilterService } from '../../application/saved-filter-service.js';
import type { SignatureService } from '../../application/signature-service.js';
import type { DocumentReceiptService } from '../../application/document-receipt-service.js';
import type { MonitoringService } from '../../application/monitoring-service.js';
import type { ConfigurationExportService } from '../../application/configuration-export-service.js';
import type { ConfigurationImportService } from '../../application/configuration-import-service.js';
import type { ConfigurationHistoryService } from '../../application/configuration-history-service.js';
import type { NotificationRepository } from '../../infrastructure/repositories/notification-repository.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { RealtimeHub } from '../../infrastructure/realtime/hub.js';
import type { AccessRevocationRepository } from '../../infrastructure/repositories/access-revocation-repository.js';
import type { WsTicketStore } from '../../infrastructure/realtime/tickets.js';
import type { RateLimitCounter } from '../../infrastructure/rate-limit/rate-limit-store.js';
import type { UserRepository } from '../../infrastructure/repositories/user-repository.js';
import type { RoleClaimRepository, SetupCodeRepository } from '../../infrastructure/repositories/role-claim-repository.js';
import type { TokenService } from '../../infrastructure/security/tokens.js';
import type pg from 'pg';

export interface Services {
  config: AppConfig;
  pool: pg.Pool;
  tokens: TokenService;
  accessRevocations: AccessRevocationRepository;
  auth: AuthService;
  documentLifecycle: DocumentLifecycleService;
  documentActions: DocumentActionsService;
  documentReads: DocumentReadService;
  signatures: SignatureService;
  receipts: DocumentReceiptService;
  sites: SiteService;
  roles: RoleService;
  attachments: AttachmentService;
  archive: ArchiveService;
  chat: ChatService;
  delegations: DelegationService;
  dms: DmService;
  dashboards: DashboardService;
  tracking: TrackingService;
  push: PushService;
  sla: SlaService;
  deadlines: DeadlineService;
  retention: RetentionService;
  savedFilters: SavedFilterService;
  documentAdmin: DocumentAdminService;
  budgets: BudgetService;
  paperPermissions: PaperPermissionService;
  rules: RulesService;
  prints: PrintService;
  canvases: CanvasService;
  pdfForms: PdfFormService;
  integrations: IntegrationService;
  automation: AutomationService;
  automationEngine: AutomationEngine;
  automationEvents: AutomationEvents;
  odataSources: ODataSourceService;
  paperPush: PaperPushService;
  etaSettings: EtaSettingsService;
  etaInvoices: EtaInvoiceService;
  etaSigning: EtaSigningService;
  etaSubmissions: EtaSubmissionService;
  portal: PortalService;
  documentLinks: DocumentLinkService;
  monitoring: MonitoringService;
  configExport: ConfigurationExportService;
  configImport: ConfigurationImportService;
  configHistory: ConfigurationHistoryService;  accounts: AccountService;
  accessRequests: AccessRequestService;
  users: UserRepository;
  roleClaims: RoleClaimRepository;
  setupCodes: SetupCodeRepository;
  notifications: NotificationRepository;
  audit: AuditRepository;
  hub: RealtimeHub;
  wsTickets: WsTicketStore;
  /** Where every rate limit counts: memory, or the shared Redis when REDIS_URL is set. */
  rateLimitCounter: RateLimitCounter;
}

declare module 'fastify' {
  interface FastifyRequest {
    principal: Principal | null;
  }
}

export function requirePrincipal(req: FastifyRequest): Principal {
  if (!req.principal) throw new Error('Route used without authentication hook');
  return req.principal;
}
