import type pg from 'pg';
import { forbidden } from '../shared/errors.js';
import { can } from '../domain/capabilities.js';
import type { Principal } from '../domain/authorization.js';
import type { ConfigTransferRepository, TransferRow } from '../infrastructure/repositories/config-transfer-repository.js';
import { CONFIG_TRANSFER_LIST_LIMIT } from '../shared/constants.js';

/** The record of configuration files moving in and out, for the settings screen. */
export class ConfigurationHistoryService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly transfers: ConfigTransferRepository,
  ) {}

  async list(p: Principal, limit: number = CONFIG_TRANSFER_LIST_LIMIT): Promise<TransferRow[]> {
    if (!can(p, 'admin.configTransfer')) throw forbidden('Only a top approver can read the configuration history');
    return this.transfers.list(this.pool, limit);
  }
}
