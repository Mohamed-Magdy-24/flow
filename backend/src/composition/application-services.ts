import { BoundedQueue } from '../infrastructure/jobs/bounded-queue.js';
import { ConcurrencySlots } from '../infrastructure/jobs/concurrency-slots.js';
import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { AuthService } from '../application/auth-service.js';
import { OidcClient } from '../application/oidc/oidc-client.js'; import { OidcService } from '../application/oidc/oidc-service.js'; import { OidcRepository } from '../infrastructure/repositories/oidc-repository.js';
import { ArchiveService } from '../application/archive-service.js';
import { AttachmentService } from '../application/attachment-service.js';
import { ChatService } from '../application/chat-service.js';
import { DmService } from '../application/dm-service.js'; import { DmStickerService } from '../application/dm-sticker-service.js'; import { DmStickerRepository } from '../infrastructure/repositories/dm-sticker-repository.js'; import { ChatPaperRunService } from '../application/chat-paper-run-service.js';
import { SlaService } from '../application/sla-service.js';
import { DeadlineService } from '../application/deadline-service.js';
import { RetentionService } from '../application/retention-service.js';
import { TrackingService } from '../application/tracking-service.js';
import { DashboardService } from '../application/dashboard-service.js'; import { DecisionTimeService } from '../application/decision-time-service.js';
import { GlobalSearchService } from '../application/global-search-service.js';
import { CycleHealthService } from '../application/cycle-health-service.js';
import { DelegationService } from '../application/delegation-service.js';
import { SavedFilterService } from '../application/saved-filter-service.js';
import { SiteService } from '../application/site-service.js';
import { RoleService } from '../application/role-service.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js'; import { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import type { Services } from '../interfaces/http/context.js';
import { AccessRequestService } from '../application/access-request-service.js';
import { AccountService } from '../application/account-service.js';
import { DocumentAdminService } from '../application/document-admin-service.js';
import { PaperPermissionService } from '../application/paper-permission-service.js';
import { RulesService } from '../application/rules-service.js';
import { PrintService } from '../application/print-service.js';
import { PaperExtrasService } from '../application/paper-extras-service.js';
import { CanvasService } from '../application/canvas-service.js';
import { PdfFormService } from '../application/pdf-form-service.js';
import { inspectPdf, needsArabicOverlay, overlayArabicValues, renderFilledPdf } from '../infrastructure/pdf/pdf-form.js';
import { imageToPdfTemplate, inspectScannedPdf, renderTemplatePagePng } from '../infrastructure/pdf/scan-ocr.js';
import { htmlToPdf } from '../infrastructure/pdf/voucher-pdf.js';
import { jsonLogger, type Logger } from '../application/ports.js';
import { MonitoringService } from '../application/monitoring-service.js';
import { ConfigurationExportService } from '../application/configuration-export-service.js';
import { ConfigurationImportService } from '../application/configuration-import-service.js';
import { ConfigurationHistoryService } from '../application/configuration-history-service.js';
import { CsvImportService } from '../application/csv-import-service.js';
import { RealtimeHub } from '../infrastructure/realtime/hub.js';
import { WsTicketStore } from '../infrastructure/realtime/tickets.js';
import { ArchiveRepository } from '../infrastructure/repositories/archive-repository.js';
import { ChatRepository } from '../infrastructure/repositories/chat-repository.js';
import { DocumentOpenRepository } from '../infrastructure/repositories/document-open-repository.js';
import { SignatureService } from '../application/signature-service.js';
import { DocumentReceiptService } from '../application/document-receipt-service.js';
import { DocumentMovementRepository } from '../infrastructure/repositories/document-movement-repository.js';
import { DmRepository } from '../infrastructure/repositories/dm-repository.js';
import { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import { PaperPermissionRepository } from '../infrastructure/repositories/paper-permission-repository.js';
import { RuleRepository } from '../infrastructure/repositories/rule-repository.js';
import { PrivilegeChangeService } from '../application/privilege-change-service.js';
import { PrivilegeChangeRepository } from '../infrastructure/repositories/privilege-change-repository.js';
import { TotpRepository } from '../infrastructure/repositories/totp-repository.js';
import { IdempotencyRepository } from '../infrastructure/repositories/idempotency-repository.js';
import { refreshTokenCodec } from '../infrastructure/security/tokens.js';
import { textExtractor } from '../infrastructure/storage/text-extractor.js';
import { pdfLayoutTextExtractor } from '../infrastructure/pdf/pdf-import-text.js';
import { zipReader } from '../infrastructure/storage/zip-reader.js';
import { composeInfrastructureServices } from './infrastructure-services.js';
import { EmailPaperService } from '../application/productivity/email-paper-service.js';
import { ImapPoller } from '../application/productivity/imap-poller.js';
import { NodeImapTransport } from '../application/productivity/imap-client.js';

export function composeApplicationServices(pool: pg.Pool, config: AppConfig, _log: Logger = jsonLogger, __prev: Awaited<ReturnType<typeof composeInfrastructureServices>>) {
const { users, roleClaims, setupCodes, audit, notifications, tokens, accessRevocations, documentsRepo, delegationRepo, attachmentRepo, archiveStore, statusRepo, signatureRepo, userSignatureRepo, deadlineRepo, documentLinks, notices, automationEvents, secrets, push, integrations, outboundDestinations, odataSources, paperPush, etaSettings, etaSigning, etaInvoices, etaSubmissions, portal, budgetSvc, documentLifecycle, documentActions, documentReads, automationEngine, rateLimitCounter, automation, passwordHasher, siteRepo, configTransfers, uploads } = __prev;
// Maker-checker: the privilege service applies through the owning surfaces, and
// those surfaces propose through it. Late-bound appliers break the cycle; all
// are assigned before the app serves a request.
/* eslint-disable prefer-const -- late-bound appliers, assigned below */
let rulesSvc: RulesService;
let accessReqSvc: AccessRequestService;
let accountsSvc: AccountService;
let rolesSvc: RoleService;
let paperSvc: PaperPermissionService;
let configImportSvc: ConfigurationImportService;
let siteSvc: SiteService;
const late = (get: () => { privilegeApplier: () => import('../application/privilege-change-service.js').PrivilegeApplier }) => ({
  checkerCapabilities: (row: never) => get().privilegeApplier().checkerCapabilities(row),
  assertChecker: (tx: never, checker: never, row: never) => get().privilegeApplier().assertChecker(tx, checker, row),
  currentBase: (tx: never, row: never) => get().privilegeApplier().currentBase(tx, row),
  apply: (tx: never, maker: never, row: never) => get().privilegeApplier().apply(tx, maker, row),
});
const privilegeChanges = new PrivilegeChangeService(pool, audit, notifications, new PrivilegeChangeRepository(), users, {
    rules: late(() => rulesSvc),
    role: late(() => rolesSvc),
    capability: { checkerCapabilities: (row) => accountsSvc.capabilityApplier().checkerCapabilities(row), assertChecker: (tx, checker, row) => accountsSvc.capabilityApplier().assertChecker(tx, checker, row), currentBase: (tx, row) => accountsSvc.capabilityApplier().currentBase(tx, row), apply: (tx, maker, row) => accountsSvc.capabilityApplier().apply(tx, maker, row) },
    'account-access': { checkerCapabilities: (row) => accountsSvc.accountAccessApplier(() => siteSvc).checkerCapabilities(row), assertChecker: (tx, checker, row) => accountsSvc.accountAccessApplier(() => siteSvc).assertChecker(tx, checker, row), currentBase: (tx, row) => accountsSvc.accountAccessApplier(() => siteSvc).currentBase(tx, row), apply: (tx, maker, row) => accountsSvc.accountAccessApplier(() => siteSvc).apply(tx, maker, row) },
    'paper-permissions': late(() => paperSvc),
    'access-request': late(() => accessReqSvc),
    'config-import': late(() => configImportSvc),
  });
accountsSvc = new AccountService(pool, audit, config.avatarMaxBytes, passwordHasher, notifications, roleClaims, setupCodes, new RefreshTokenRepository(), new PaperPermissionRepository(), privilegeChanges);
rulesSvc = new RulesService(pool, audit, new RuleRepository(), users, privilegeChanges);
accessReqSvc = new AccessRequestService(pool, audit, notifications, accountsSvc, privilegeChanges);
rolesSvc = new RoleService(pool, new RoleRepository(), audit, privilegeChanges);
paperSvc = new PaperPermissionService(pool, audit, new PaperPermissionRepository(), privilegeChanges);
configImportSvc = new ConfigurationImportService(pool, audit, statusRepo, roleClaims, passwordHasher, configTransfers, privilegeChanges);
siteSvc = new SiteService(pool, siteRepo, audit, passwordHasher, roleClaims, notifications, privilegeChanges);
/* eslint-enable prefer-const */
// Email-to-paper (#55): one pipeline for the paste endpoint and the mailbox
// poller; the poller is inert until the operator enables and configures it.
const attachments = new AttachmentService(pool, documentsRepo, attachmentRepo, audit, archiveStore, config.attachmentMaxBytes, { maxEntries: config.bulkZipMaxEntries, maxTotalBytes: config.bulkZipMaxTotalBytes }, config.listTotalCap, uploads, new DmRepository()); const stickers = new DmStickerService(pool, new DmStickerRepository(), archiveStore, uploads, new DmRepository(), notifications); const paperRun = new ChatPaperRunService(pool, documentsRepo, new DmRepository(), documentLifecycle);
const emailPaper = new EmailPaperService({ pool, users, documentLifecycle, attachments });
const imapPoller = new ImapPoller(config.imap, new NodeImapTransport(), (raw) => emailPaper.ingestFromMailbox(raw, config.imap));
const authSvc = new AuthService(pool, config, tokens, users, new RefreshTokenRepository(), audit, passwordHasher, refreshTokenCodec, new TotpRepository(), secrets, new NotificationRepository());
const oidcSvc = new OidcService({ pool, config, client: new OidcClient(config.oidc), repo: new OidcRepository(), users, totp: new TotpRepository(), audit, auth: authSvc, secrets, digest: (v) => refreshTokenCodec.digest(v), newToken: () => refreshTokenCodec.generate() });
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
    auth: authSvc,
    oidc: oidcSvc,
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
    paperPermissions: paperSvc,
    rules: rulesSvc,
    prints: new PrintService(pool, documentReads, audit),
    paperExtras: new PaperExtrasService(pool, documentReads, documentLifecycle, users, notifications, audit),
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
    configImport: configImportSvc,
    configHistory: new ConfigurationHistoryService(pool, configTransfers),
    csvImport: new CsvImportService(pool, audit, passwordHasher, documentLifecycle, pdfLayoutTextExtractor),
    integrations,
    outboundDestinations,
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
    accessRequests: accessReqSvc,
    privilegeChanges,
    sites: siteSvc,
    roles: rolesSvc,
    attachments, stickers, paperRun, emailPaper, imapPoller,
    archive: new ArchiveService(pool, new ArchiveRepository(), audit, archiveStore, config.attachmentMaxBytes, { maxEntries: config.archiveZipMaxEntries, maxTotalBytes: config.archiveZipMaxTotalBytes }, textExtractor, zipReader, new BoundedQueue(config.extractionConcurrency, config.extractionMaxPending), new ConcurrencySlots(config.archiveImportConcurrency), config.listTotalCap, uploads),
    chat: new ChatService(pool, documentsRepo, new ChatRepository(), attachmentRepo, audit, notifications, users, config.chatEditMinutes),
    dms: new DmService(pool, new DmRepository(), users, documentsRepo, notifications),
    dashboards: new DashboardService(pool), decisionTime: new DecisionTimeService(pool),
    globalSearch: new GlobalSearchService(pool, documentsRepo),
    cycleHealth: new CycleHealthService(pool),
    rateLimitCounter,
    tracking: new TrackingService(pool, documentReads, users, audit, new DocumentMovementRepository(), notifications),
    push,
  };
}

export function composeServices(pool: pg.Pool, config: AppConfig, log: Logger = jsonLogger): Services {
const __s1 = composeInfrastructureServices(pool, config, log);
return composeApplicationServices(pool, config, log, __s1);
}
