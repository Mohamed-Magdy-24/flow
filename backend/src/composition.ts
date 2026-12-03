import type pg from 'pg';
import type { AppConfig } from './config/env.js';
import { AuthService } from './application/auth-service.js';
import { DocumentService } from './application/document-service.js';
import { SiteService } from './application/site-service.js';
import type { Services } from './interfaces/http/context.js';
import { AuditRepository } from './infrastructure/repositories/audit-repository.js';
import { DocumentRepository } from './infrastructure/repositories/document-repository.js';
import { NotificationRepository } from './infrastructure/repositories/notification-repository.js';
import { RefreshTokenRepository } from './infrastructure/repositories/refresh-token-repository.js';
import { SiteRepository } from './infrastructure/repositories/site-repository.js';
import { UserRepository } from './infrastructure/repositories/user-repository.js';
import { TokenService } from './infrastructure/security/tokens.js';

/** Composition root: the only place that wires concrete classes together. */
export function composeServices(pool: pg.Pool, config: AppConfig): Services {
  const users = new UserRepository();
  const audit = new AuditRepository();
  const notifications = new NotificationRepository();
  const tokens = new TokenService(config.jwtAccessSecret, config.jwtAccessTtlSeconds);
  return {
    config,
    pool,
    tokens,
    users,
    notifications,
    auth: new AuthService(pool, config, tokens, users, new RefreshTokenRepository()),
    documents: new DocumentService(pool, new DocumentRepository(), users, audit, notifications),
    sites: new SiteService(pool, new SiteRepository(), audit),
  };
}
