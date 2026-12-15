import type pg from 'pg';

/**
 * Reference data for every installation. The role catalogue is seeded by migration 091 (the
 * sixteen system roles with their flags and capability bundles) and edited from the settings
 * screen after that, so startup inserts nothing: re-seeding names here would overwrite an
 * administrator's catalogue edits on every boot. A fresh production install still starts with
 * no document type and no cycle, because those are the factory's own papers.
 * Demonstration content lives in demo-configuration.ts and is only seeded when SEED_DEMO is on.
 */
export async function seedReference(_pool: pg.Pool): Promise<void> {
  // Intentionally empty: migration 091 is the seed. Kept so migrate/seed entry points keep
  // one call that means "reference data is in place".
}
