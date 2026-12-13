import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Reads the nearest .env into process.env without adding a dependency. A variable already set in the
 * real environment always wins, so a shell override is never silently replaced by the file. Both the
 * working directory and the backend folder are checked, because `npm run migrate` is run from either.
 */
export function loadDotEnv(): string | null {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), 'backend', '.env'),
    path.resolve(process.cwd(), '..', '.env'),
  ];
  const file = candidates.find((p) => existsSync(p));
  if (!file) return null;
  const text = readFileSync(file, 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
  return file;
}
