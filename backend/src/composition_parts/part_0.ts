import { uploadPolicy } from '../domain/upload-policy.js';
import type pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { DocumentLinkService } from '../application/document-link-service.js';
import { CreationNoticeService } from '../application/creation-notice-service.js';
import { PushService } from '../application/push-service.js';
import { PushRepository } from '../infrastructure/repositories/push-repository.js';
import { FcmClient } from '../infrastructure/push/fcm-client.js';
import { WebPushClient } from '../infrastructure/push/web-push-client.js';
import { DocumentLifecycleService } from '../application/document-lifecycle-service.js';
import { DocumentActionsService } from '../application/document-actions-service.js';
import { DocumentReadService } from '../application/document-read-service.js';
import { RoleRepository } from '../infrastructure/repositories/role-repository.js';
import { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import { AccountService } from '../application/account-service.js';
import { BudgetService } from '../application/budget-service.js';
import { IntegrationService } from '../application/integration-service.js';
import { AutomationService } from '../application/automation-service.js';
import { AutomationEngine } from '../application/automation-engine.js';
import { AutomationEvents } from '../application/automation-events.js';
import { AutomationRepository } from '../infrastructure/repositories/automation-repository.js';
import { CounterRateLimiter } from '../infrastructure/jobs/fixed-window-limiter.js';
import { createRateLimitCounter } from '../infrastructure/rate-limit/rate-limit-store.js';
import { jsonLogger, type Logger } from '../application/ports.js';
import { ODataSourceService } from '../application/odata-source-service.js';
import { PaperPushService } from '../application/paper-push-service.js';
import { ReferenceService } from '../application/reference-service.js';
import { IntegrationSecret } from '../infrastructure/security/integration-secret.js';
import { HttpIntegrationTransport } from '../infrastructure/integrations/http-integration-transport.js';
import { resolveIntegrationKey } from '../infrastructure/security/integration-key.js';
import { EtaRepository } from '../infrastructure/repositories/eta-repository.js';
import { EtaApiClient } from '../infrastructure/eta/eta-api-client.js';
import { HttpSigningBridge } from '../infrastructure/eta/signing-bridge-client.js';
import { EtaSettingsService } from '../application/eta-settings-service.js';
import { EtaInvoiceService } from '../application/eta-invoice-service.js';
import { EtaSigningService } from '../application/eta-signing-service.js';
import { EtaSubmissionService } from '../application/eta-submission-service.js';
import { PortalService } from '../application/portal-service.js';
import { EtaPortalClient } from '../infrastructure/eta/portal-client.js';
import { AttachmentRepository } from '../infrastructure/repositories/attachment-repository.js';
import { LocalAttachmentStore } from '../infrastructure/storage/local-attachment-store.js';
import { DelegationRepository } from '../infrastructure/repositories/delegation-repository.js';
import { DocumentRepository } from '../infrastructure/repositories/document-repository.js';
import { DocumentSignatureRepository } from '../infrastructure/repositories/document-signature-repository.js';
import { DocumentStatusRepository } from '../infrastructure/repositories/document-status-repository.js';
import { UserSignatureRepository } from '../infrastructure/repositories/user-signature-repository.js';
import { DeadlineRepository } from '../infrastructure/repositories/deadline-repository.js';
import { NotificationRepository } from '../infrastructure/repositories/notification-repository.js';
import { RefreshTokenRepository } from '../infrastructure/repositories/refresh-token-repository.js';
import { PaperPermissionRepository } from '../infrastructure/repositories/paper-permission-repository.js';
import { IdempotencyRepository } from '../infrastructure/repositories/idempotency-repository.js';
import { AccessRevocationRepository } from '../infrastructure/repositories/access-revocation-repository.js';
import { RoleClaimRepository, SetupCodeRepository } from '../infrastructure/repositories/role-claim-repository.js';
import { SiteRepository } from '../infrastructure/repositories/site-repository.js';
import { ConfigTransferRepository } from '../infrastructure/repositories/config-transfer-repository.js';
import { UserRepository } from '../infrastructure/repositories/user-repository.js';
import { TokenService } from '../infrastructure/security/tokens.js';
import { createPasswordHasher } from '../infrastructure/security/password.js';

export function __composeServices_part1(pool: pg.Pool, config: AppConfig, log: Logger = jsonLogger) {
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
const automationRepo = new AutomationRepository();
const automationEvents = new AutomationEvents(pool, automationRepo, log);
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
return { users, roleClaims, setupCodes, audit, notifications, tokens, accessRevocations, documentsRepo, delegationRepo, attachmentRepo, archiveStore, statusRepo, signatureRepo, userSignatureRepo, deadlineRepo, documentLinks, notices, automationRepo, automationEvents, resolvedKey, secrets, push, references, integrations, odataSources, paperPush, etaRepo, etaSettings, etaSigning, etaInvoices, etaEndpoints, etaSubmissions, portal, budgetSvc, documentDeps, documentLifecycle, documentActions, documentReads, automationEngine, rateLimitCounter, automation, passwordHasher, siteRepo, configTransfers, uploads, accountsSvc };
}
