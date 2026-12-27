import type pg from 'pg';

/**
 * The runtime database role must never be able to bypass row security.
 *
 * Migration 102 made the API connect as flow_app (NOSUPERUSER, NOBYPASSRLS,
 * DML only, owns nothing) while the owner role stays with migrations and
 * backups. A compose override once pointed the runtime back at the owner
 * (docker-compose.scale.yml), which silently defeats every RLS policy: the
 * owner bypasses RLS on tables without FORCE, and a superuser bypasses it
 * everywhere. This check runs before listen, on both pools (the pooled
 * request path and the direct job/lock path), so that misconfiguration
 * refuses to start instead of serving traffic unscoped.
 */
export interface RuntimeRoleFacts {
  role: string;
  isSuperuser: boolean;
  bypassesRls: boolean;
  /** Public tables owned by the runtime role; the owner is RLS-exempt unless FORCE. */
  ownedTables: number;
}

/** Why this role may not serve traffic, or null when it is a least-privilege runtime role. */
export function runtimeRoleProblem(facts: RuntimeRoleFacts): string | null {
  if (facts.isSuperuser) return `database role "${facts.role}" is a superuser and bypasses row security`;
  if (facts.bypassesRls) return `database role "${facts.role}" has BYPASSRLS and bypasses row security`;
  if (facts.ownedTables > 0) return `database role "${facts.role}" owns ${facts.ownedTables} public table(s); the table owner bypasses row security unless FORCE is set`;
  return null;
}

const FACTS_SQL = `
  SELECT current_user AS role,
         COALESCE((SELECT rolsuper FROM pg_roles WHERE rolname = current_user), false) AS is_superuser,
         COALESCE((SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user), false) AS bypasses_rls,
         (SELECT count(*)::int FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
             AND c.relowner = (SELECT oid FROM pg_roles WHERE rolname = current_user)) AS owned_tables`;

/**
 * Refuses (production) or warns (development/test, where the embedded/demo
 * database legitimately runs as its owner) when a pool connects as a role
 * that can bypass RLS. `label` names the pool in the message.
 */
export async function assertRuntimeDbRole(
  pool: pg.Pool,
  label: string,
  nodeEnv: string,
  warn: (message: string) => void = (message) => console.error(JSON.stringify({ level: 'warn', msg: message })),
): Promise<void> {
  const r = await pool.query<{ role: string; is_superuser: boolean; bypasses_rls: boolean; owned_tables: number }>(FACTS_SQL);
  const row = r.rows[0];
  if (!row) throw new Error(`Could not read the ${label} database role at startup`);
  const problem = runtimeRoleProblem({
    role: row.role,
    isSuperuser: row.is_superuser,
    bypassesRls: row.bypasses_rls,
    ownedTables: row.owned_tables,
  });
  if (!problem) return;
  const message = `Refusing to start: the ${label} connection's ${problem}. Connect the API as the least-privilege runtime role (flow_app); keep the owner role for migrations and backups only.`;
  if (nodeEnv === 'production') throw new Error(message);
  warn(`${message} (allowed outside production only)`);
}
