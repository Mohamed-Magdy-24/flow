import { cpSync, mkdtempSync, readdirSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { describe, expect, it } from 'vitest';
import { createPool } from '../../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../../src/infrastructure/db/migrate.js';

describe('migration 114 backfill', () => {
  it('registers every pre-existing configured address as pending', async () => {
    const pre = mkdtempSync(path.join(os.tmpdir(), 'flow-mig-dest-'));
    for (const f of readdirSync(path.resolve('migrations')).filter((f) => f.endsWith('.sql') && f < '114_')) {
      cpSync(path.join(path.resolve('migrations'), f), path.join(pre, f));
    }
    const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-pg-dest-'));
    const port = 20000 + Math.floor(Math.random() * 20000);
    const pg = new EmbeddedPostgres({
      databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test',
      port, persistent: false, onLog: () => {}, onError: () => {},
    });
    await pg.initialise();
    await pg.start();
    const pool = createPool(`postgres://flow:flow-test@localhost:${port}/postgres`);
    try {
      await runMigrations(pool, pre);
      const user = await pool.query(
        "INSERT INTO users (email, full_name, password_hash) VALUES ('a@flow.test', 'A', 'x') RETURNING id",
      );
      const integration = await pool.query(
        "INSERT INTO integrations (code, name_en, name_ar, owner_user_id) VALUES ('NAV', 'NAV', 'NAV', $1) RETURNING id",
        [user.rows[0].id],
      );
      await pool.query(
        `INSERT INTO integration_sources (integration_id, name, service_url, entity_set, owner_user_id)
         VALUES ($1, 'NAV', 'http://nav:7048/DynamicsNAV/OData/', 'Invoices', $2)`,
        [integration.rows[0].id, user.rows[0].id],
      );
      await pool.query(
        `INSERT INTO integration_endpoints (integration_id, direction, url, owner_user_id)
         VALUES ($1, 'outbound', 'https://hooks.example.com:8443/flow/in', $2)`,
        [integration.rows[0].id, user.rows[0].id],
      );
      await pool.query(
        "INSERT INTO outbound_destinations (host, allow_private) VALUES ('legacy.example.com', false)",
      );
      const workflow = await pool.query(
        `INSERT INTO automation_workflows (name_en, name_ar, owner_user_id, acting_user_id, created_by)
         VALUES ('W', 'W', $1, $1, $1) RETURNING id`,
        [user.rows[0].id],
      );
      await pool.query(
        `INSERT INTO automation_versions (workflow_id, version_no, definition, created_by)
         VALUES ($1, 1, $2::jsonb, $3)`,
        [
          workflow.rows[0].id,
          JSON.stringify({
            version: 1,
            nodes: [{ id: 'w', kind: 'action', config: { action: 'webhook', url: 'http://192.168.1.20:9000/hook' } }],
            edges: [],
          }),
          user.rows[0].id,
        ],
      );
      await runMigrations(pool, path.resolve('migrations'));
      const rows = await pool.query(
        'SELECT scheme, host, port, base_path, status, purpose, allow_private FROM outbound_destinations ORDER BY host, base_path',
      );
      expect(rows.rows).toEqual([
        { scheme: 'http', host: '192.168.1.20', port: 9000, base_path: '/hook', status: 'pending', purpose: 'automation_webhook', allow_private: true },
        { scheme: 'https', host: 'hooks.example.com', port: 8443, base_path: '/flow/in', status: 'pending', purpose: 'integration_endpoint', allow_private: false },
        { scheme: 'https', host: 'legacy.example.com', port: 443, base_path: '/', status: 'pending', purpose: 'manual', allow_private: false },
        { scheme: 'http', host: 'nav', port: 7048, base_path: '/DynamicsNAV/OData', status: 'pending', purpose: 'odata_source', allow_private: true },
      ]);
    } finally {
      await pool.end();
      await pg.stop();
    }
  }, 180_000);
});
