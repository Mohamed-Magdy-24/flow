import { uploadPolicy } from './domain/upload-policy.js';
import { BoundedQueue } from './infrastructure/jobs/bounded-queue.js';
import { ConcurrencySlots } from './infrastructure/jobs/concurrency-slots.js';
import type pg from 'pg';
import type { AppConfig } from './config/env.js';
import { AuthService } from './application/auth-service.js';
import { ArchiveService } from './application/archive-service.js';
import { AttachmentService } from './application/attachment-service.js';
import { ChatService } from './application/chat-service.js';
import { DmService } from './application/dm-service.js';
import { SlaService } from './application/sla-service.js';
import { DeadlineService } from './application/deadline-service.js';
import { DocumentLinkService } from './application/document-link-service.js';
import { CreationNoticeService } from './application/creation-notice-service.js';
import { RetentionService } from './application/retention-service.js';
import { TrackingService } from './application/tracking-service.js';
import { PushService } from './application/push-service.js';
import { PushRepository } from './infrastructure/repositories/push-repository.js';
import { FcmClient } from './infrastructure/push/fcm-client.js';
import { WebPushClient } from './infrastructure/push/web-push-client.js';
import { DashboardService } from './application/dashboard-service.js';
import { DocumentLifecycleService } from './application/document-lifecycle-service.js';
import { DocumentActionsService } from './application/document-actions-service.js';
import { DocumentReadService } from './application/document-read-service.js';
import { DelegationService } from './application/delegation-service.js';
import { SavedFilterService } from './application/saved-filter-service.js';
import { SiteService } from './application/site-service.js';
import { RoleService } from './application/role-service.js';
import { RoleRepository } from './infrastructure/repositories/role-repository.js';
import type { Services } from './interfaces/http/context.js';
import { AuditRepository } from './infrastructure/repositories/audit-repository.js';
import { AccountService } from './application/account-service.js';
import { AccessRequestService } from './application/access-request-service.js';
import { DocumentAdminService } from './application/document-admin-service.js';
import { BudgetService } from './application/budget-service.js';
import { PaperPermissionService } from './application/paper-permission-service.js';
import { RulesService } from './application/rules-service.js';
import { PrintService } from './application/print-service.js';
import { CanvasService } from './application/canvas-service.js';
import { PdfFormService } from './application/pdf-form-service.js';
import { inspectPdf, needsArabicOverlay, overlayArabicValues, renderFilledPdf } from './infrastructure/pdf/pdf-form.js';
import { imageToPdfTemplate, inspectScannedPdf, renderTemplatePagePng } from './infrastructure/pdf/scan-ocr.js';
import { htmlToPdf } from './infrastructure/pdf/voucher-pdf.js';
import { IntegrationService } from './application/integration-service.js';
import { AutomationService } from './application/automation-service.js';
import { AutomationEngine } from './application/automation-engine.js';
import { AutomationEvents } from './application/automation-events.js';
import { AutomationRepository } from './infrastructure/repositories/automation-repository.js';
import { CounterRateLimiter } from './infrastructure/jobs/fixed-window-limiter.js';
import { createRateLimitCounter } from './infrastructure/rate-limit/rate-limit-store.js';
import { jsonLogger, type Logger } from './application/ports.js';
import { ODataSourceService } from './application/odata-source-service.js';
import { PaperPushService } from './application/paper-push-service.js';
import { ReferenceService } from './application/reference-service.js';
import { IntegrationSecret } from './infrastructure/security/integration-secret.js';
import { HttpIntegrationTransport } from './infrastructure/integrations/http-integration-transport.js';
import { resolveIntegrationKey } from './infrastructure/security/integration-key.js';
import { EtaRepository } from './infrastructure/repositories/eta-repository.js';
import { EtaApiClient } from './infrastructure/eta/eta-api-client.js';
import { HttpSigningBridge } from './infrastructure/eta/signing-bridge-client.js';
import { EtaSettingsService } from './application/eta-settings-service.js';
import { EtaInvoiceService } from './application/eta-invoice-service.js';
import { EtaSigningService } from './application/eta-signing-service.js';
import { EtaSubmissionService } from './application/eta-submission-service.js';
import { PortalService } from './application/portal-service.js';
import { EtaPortalClient } from './infrastructure/eta/portal-client.js';
import { MonitoringService } from './application/monitoring-service.js';
import { ConfigurationExportService } from './application/configuration-export-service.js';
import { ConfigurationImportService } from './application/configuration-import-service.js';
import { ConfigurationHistoryService } from './application/configuration-history-service.js';import { RealtimeHub } from './infrastructure/realtime/hub.js';
import { WsTicketStore } from './infrastructure/realtime/tickets.js';
import { ArchiveRepository } from './infrastructure/repositories/archive-repository.js';
import { AttachmentRepository } from './infrastructure/repositories/attachment-repository.js';
import { ChatRepository } from './infrastructure/repositories/chat-repository.js';
import { LocalAttachmentStore } from './infrastructure/storage/local-attachment-store.js';
import { DelegationRepository } from './infrastructure/repositories/delegation-repository.js';
import { DocumentRepository } from './infrastructure/repositories/document-repository.js';
import { DocumentSignatureRepository } from './infrastructure/repositories/document-signature-repository.js';
import { DocumentStatusRepository } from './infrastructure/repositories/document-status-repository.js';
import { UserSignatureRepository } from './infrastructure/repositories/user-signature-repository.js';
import { DocumentOpenRepository } from './infrastructure/repositories/document-open-repository.js';
import { SignatureService } from './application/signature-service.js';
import { DocumentReceiptService } from './application/document-receipt-service.js';
import { DocumentMovementRepository } from './infrastructure/repositories/document-movement-repository.js';
import { DeadlineRepository } from './infrastructure/repositories/deadline-repository.js';
import { DmRepository } from './infrastructure/repositories/dm-repository.js';
import { NotificationRepository } from './infrastructure/repositories/notification-repository.js';
import { RefreshTokenRepository } from './infrastructure/repositories/refresh-token-repository.js';
import { PaperPermissionRepository } from './infrastructure/repositories/paper-permission-repository.js';
import { RuleRepository } from './infrastructure/repositories/rule-repository.js';
import { TotpRepository } from './infrastructure/repositories/totp-repository.js';
import { IdempotencyRepository } from './infrastructure/repositories/idempotency-repository.js';
import { AccessRevocationRepository } from './infrastructure/repositories/access-revocation-repository.js';
import { RoleClaimRepository, SetupCodeRepository } from './infrastructure/repositories/role-claim-repository.js';
import { SiteRepository } from './infrastructure/repositories/site-repository.js';
import { ConfigTransferRepository } from './infrastructure/repositories/config-transfer-repository.js';
import { UserRepository } from './infrastructure/repositories/user-repository.js';
import { TokenService, refreshTokenCodec } from './infrastructure/security/tokens.js';
import { createPasswordHasher } from './infrastructure/security/password.js';
import { textExtractor } from './infrastructure/storage/text-extractor.js';
import { zipReader } from './infrastructure/storage/zip-reader.js';

/** Composition root: the only place that wires concrete classes together. */
export function composeServices(pool: pg.Pool, config: AppConfig, log: Logger = jsonLogger): Services {
  const users = new UserRepository();
  const roleClaims = new RoleClaimRepository();
  const setupCodes = new SetupCodeRepository();
  const audit = new AuditRepository();
  const notifications = new NotificationRepository();
  const tokens = new TokenService(config.jwtAccessSecret, config.jwtAccessTtlSeconds);
  const accessRevocations = new AccessRevocationRepository();
  const documentsRepo = new DocumentRepository();
  const delegationRepo = new DelegationRepository();
  const attachmentRepo = new AttachmentRepository();
  const archiveStore = new LocalAttachmentStore(config.attachmentsDir);
  const statusRepo = new DocumentStatusRepository();
  const signatureRepo = new DocumentSignatureRepository();
  const userSignatureRepo = new UserSignatureRepository();
  const deadlineRepo = new DeadlineRepository();
  const documentLinks = new DocumentLinkService(pool, documentsRepo);
  const notices = new CreationNoticeService(documentsRepo, users, notifications);
  // The automation engine sits beside the integrations: the same sealed secrets, the same queue idea,
  // and the paper side telling it what happened inside the transaction that changed the paper.
  const automationRepo = new AutomationRepository();
  const automationEvents = new AutomationEvents(pool, automationRepo, log);
  // A key in the environment wins; without one, a key is generated on the first boot and kept in a file
  // only the server can read, so the first person who connects an account is never refused over a key.
  const resolvedKey = resolveIntegrationKey(config.integrationSecretKey, config.integrationSecretKeyFile);
  if (resolvedKey.generated) {
    console.info(`[flow] no INTEGRATION_SECRET_KEY was set, so one was generated and kept at ${resolvedKey.path}; it is reused on every start`);
  }
  const secrets = new IntegrationSecret(resolvedKey.key);
  const push = new PushService(pool, new PushRepository(), notifications, secrets, config.push, {
    fcm: config.push.fcm ? new FcmClient(config.push.fcm, config.push.timeoutMs, config.push.ttlSeconds) : null,
    webpush: config.push.webPush
      ? new WebPushClient(config.push.webPush, config.push.timeoutMs, config.push.ttlSeconds)
      : null,
  });
  const references = new ReferenceService(pool, audit);
  const integrations = new IntegrationService(pool, audit, secrets, new HttpIntegrationTransport(secrets), new RoleRepository(), users, documentsRepo, references, config.installationCurrency);
  const odataSources = new ODataSourceService(pool, audit, secrets, integrations);
  const paperPush = new PaperPushService(pool, odataSources, references);
  const etaRepo = new EtaRepository();
  const etaSettings = new EtaSettingsService(pool, etaRepo, audit, secrets);
  const etaSigning = new EtaSigningService(
    pool,
    etaRepo,
    documentsRepo,
    audit,
    new HttpSigningBridge({ url: config.eta.signingBridgeUrl, token: config.eta.signingBridgeToken, timeoutMs: config.eta.requestTimeoutMs }),
  );
  const etaInvoices = new EtaInvoiceService(pool, etaRepo, documentsRepo, audit, config.installationCurrency);
  const etaEndpoints =
    config.eta.identityBaseUrl && config.eta.apiBaseUrl
      ? {
          preproduction: { identityBaseUrl: config.eta.identityBaseUrl, apiBaseUrl: config.eta.apiBaseUrl },
          production: { identityBaseUrl: config.eta.identityBaseUrl, apiBaseUrl: config.eta.apiBaseUrl },
        }
      : undefined;
  const etaSubmissions = new EtaSubmissionService(
    pool,
    etaRepo,
    documentsRepo,
    audit,
    etaSettings,
    new EtaApiClient({ timeoutMs: config.eta.requestTimeoutMs, ...(etaEndpoints ? { endpoints: etaEndpoints } : {}) }),
  );
  const portal = new PortalService(
    pool,
    audit,
    secrets,
    new EtaPortalClient({
      timeoutMs: config.eta.requestTimeoutMs,
      ...(config.eta.portalBaseUrl
        ? { endpoints: { preproduction: config.eta.portalBaseUrl, production: config.eta.portalBaseUrl } }
        : {}),
    }),
  );
  // One budget reader for both the report and the paper path: the figures a screen shows and the
  // limit a submit is judged against are the same reading of the same papers.
  const budgetSvc = new BudgetService(pool, audit, config.installationCurrency);
  const documentDeps = {
    pool,
    docs: documentsRepo,
    users,
    audit,
    notifications,
    delegations: delegationRepo,
    statuses: statusRepo,
    signatures: signatureRepo,
    userSignatures: userSignatureRepo,
    deadlines: deadlineRepo,
    idempotency: new IdempotencyRepository(),
    links: documentLinks,
    notices,
    budgets: budgetSvc,
    limits: { signatureMaxBytes: config.signatureMaxBytes },
    deadlineWindow: config.deadlineWindow,
    integrations,
    references,
    automation: automationEvents,
  };
  const documentLifecycle = new DocumentLifecycleService(documentDeps);
  const documentActions = new DocumentActionsService(documentDeps);
  const documentReads = new DocumentReadService(documentDeps);
  const automationEngine = new AutomationEngine({
    pool,
    repo: automationRepo,
    users,
    lifecycle: documentLifecycle,
    actions: documentActions,
    notifications,
    audit,
    secrets,
    config: {
      retry: config.automation.retry,
      leaseSeconds: config.automation.leaseSeconds,
      batch: config.automation.batch,
      maxDepth: config.automation.maxDepth,
      httpTimeoutMs: config.automation.httpTimeoutMs,
    },
    log,
  });
  // One counter for every rate limit: this process's memory, or the shared Redis when REDIS_URL
  // is set, so a multi-replica deployment counts each limit once instead of once per replica.
  const rateLimitCounter = createRateLimitCounter(config);
  const automation = new AutomationService(
    pool,
    automationRepo,
    audit,
    users,
    secrets,
    automationEngine,
    documentsRepo,
    new CounterRateLimiter(rateLimitCounter, config.automation.webhookPerMinute, 60_000, 'webhook:'),
    config.automation.webhookMaxBytes,
  );
  const passwordHasher = createPasswordHasher(config.argon2);
  const siteRepo = new SiteRepository();
  const configTransfers = new ConfigTransferRepository();
  const uploads = uploadPolicy(config.uploads.blockedMimeTypes, config.uploads.blockedExtensions);
  const accountsSvc = new AccountService(pool, audit, config.avatarMaxBytes, passwordHasher, notifications, roleClaims, setupCodes, new RefreshTokenRepository(), new PaperPermissionRepository());
  return {
    config,
    pool,
    tokens,
    accessRevocations,
    users,
    roleClaims,
    setupCodes,
    notifications,
    audit,
    hub: new RealtimeHub({ socketsPerUser: config.realtime.socketsPerUser }),
    wsTickets: new WsTicketStore(config.realtimeTicket),
    auth: new AuthService(pool, config, tokens, users, new RefreshTokenRepository(), audit, passwordHasher, refreshTokenCodec, new TotpRepository(), secrets),
    documentLifecycle,
    documentActions,
    documentReads,
    signatures: new SignatureService(pool, userSignatureRepo, audit, { signatureMaxBytes: config.signatureMaxBytes }),
    receipts: new DocumentReceiptService(pool, documentsRepo, new DocumentOpenRepository()),
    sla: new SlaService(pool, documentReads, users, notifications, audit),
    deadlines: new DeadlineService(pool, deadlineRepo, users, notifications, audit, config.deadlineWindow),
    retention: new RetentionService(pool, new RefreshTokenRepository(), users, accessRevocations, new TotpRepository(), new IdempotencyRepository(), config.retention),
    delegations: new DelegationService(pool, delegationRepo, users, notifications, audit),
    savedFilters: new SavedFilterService(pool, audit),
    documentAdmin: new DocumentAdminService(pool, audit, statusRepo, notices, new CanvasService(pool, statusRepo, audit)),
    budgets: budgetSvc,
    paperPermissions: new PaperPermissionService(pool, audit, new PaperPermissionRepository()),
    rules: new RulesService(pool, audit, new RuleRepository(), users),
    prints: new PrintService(pool, documentReads, audit),
    canvases: new CanvasService(pool, statusRepo, audit),
    pdfForms: new PdfFormService(pool, documentReads, signatureRepo, archiveStore, audit, {
      // A scan or photo has no text layer: OCR proposes its fields from the page image.
      inspect: async (bytes) => {
        const inspection = await inspectPdf(bytes);
        if (inspection.kind !== 'scan') return inspection;
        const scanned = await inspectScannedPdf(bytes, inspection.pages).catch(() => null);
        return scanned && scanned.fields.length > 0
          ? { ...inspection, fields: scanned.fields, textChars: scanned.textChars, ocr: true }
          : inspection;
      },
      imageToPdf: imageToPdfTemplate,
      pageSizes: async (bytes) => (await inspectPdf(bytes)).pages,
      renderPagePng: renderTemplatePagePng,
      render: async (template, fields, values, signatures, options) => {
        const bytes = await renderFilledPdf(template, fields, values, signatures, options);
        return needsArabicOverlay(fields, values)
          ? overlayArabicValues(bytes, fields, values, { chromePath: config.chromePath, chromeNoSandbox: config.chromeNoSandbox }, options, htmlToPdf)
          : bytes;
      },
    }),
    documentLinks,
    monitoring: new MonitoringService(pool),
    configExport: new ConfigurationExportService(pool, audit, statusRepo, configTransfers),
    configImport: new ConfigurationImportService(pool, audit, statusRepo, roleClaims, passwordHasher, configTransfers),
    configHistory: new ConfigurationHistoryService(pool, configTransfers),
    integrations,
    automation,
    automationEngine,
    automationEvents,
    odataSources,
    paperPush,
    accounts: accountsSvc,
    etaSettings,
    etaInvoices,
    etaSigning,
    etaSubmissions,
    portal,
    accessRequests: new AccessRequestService(pool, audit, notifications, accountsSvc),
    sites: new SiteService(pool, siteRepo, audit, passwordHasher, roleClaims, notifications),
    roles: new RoleService(pool, new RoleRepository(), audit),
    attachments: new AttachmentService(pool, documentsRepo, attachmentRepo, audit, archiveStore, config.attachmentMaxBytes, { maxEntries: config.bulkZipMaxEntries, maxTotalBytes: config.bulkZipMaxTotalBytes }, config.listTotalCap, uploads),
    archive: new ArchiveService(pool, new ArchiveRepository(), audit, archiveStore, config.attachmentMaxBytes, { maxEntries: config.archiveZipMaxEntries, maxTotalBytes: config.archiveZipMaxTotalBytes }, textExtractor, zipReader, new BoundedQueue(config.extractionConcurrency, config.extractionMaxPending), new ConcurrencySlots(config.archiveImportConcurrency), config.listTotalCap, uploads),
    chat: new ChatService(pool, documentsRepo, new ChatRepository(), attachmentRepo, audit, notifications, config.chatEditMinutes),
    dms: new DmService(pool, new DmRepository(), users, documentsRepo, notifications),
    dashboards: new DashboardService(pool),
    rateLimitCounter,
    tracking: new TrackingService(pool, documentReads, users, audit, new DocumentMovementRepository(), notifications),
    push,
  };
}
