import type pg from 'pg';

/**
 * The bundle is the catalogue; the generated cap:* access_rules are its
 * enforcement. Rewriting both in one transaction keeps the settings screen
 * and the rules engine in step. Manual rules on the role are untouched.
 * Shared by the role service and configuration import (#59), so a role that
 * arrives in a file is enforced exactly like one edited on screen.
 */
export async function writeRoleBundle(
  tx: pg.PoolClient, code: string, capabilities: readonly string[],
): Promise<void> {
  await tx.query('DELETE FROM role_capabilities WHERE role_code = $1', [code]);
  await tx.query(
    `DELETE FROM access_rules WHERE origin = 'generated' AND subject_kind = 'role'
       AND subject_role_code = $1 AND code LIKE 'cap:%'`,
    [code],
  );
  if (capabilities.length === 0) return;
  await tx.query(
    'INSERT INTO role_capabilities (role_code, capability) SELECT $1, unnest($2::text[])',
    [code, [...capabilities]],
  );
  await tx.query(
    `INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin, note)
     SELECT 'cap:' || cap || ':role:' || $1, 'role', $1, cap, 'global', 'allow', 'generated',
            'Held by the position role by default'
       FROM unnest($2::text[]) AS cap`,
    [code, [...capabilities]],
  );
}

/**
 * An all-factories role reaches both factories through the visibility
 * capability; the flag alone granted nothing, so the bundle always carries
 * it while the flag is on, whatever the checkboxes (or the file) said.
 */
export function bundleWithVisibility(allSites: boolean, capabilities: readonly string[]): string[] {
  return allSites && !capabilities.includes('visibility.otherFactories')
    ? [...capabilities, 'visibility.otherFactories'].sort()
    : [...capabilities];
}
