import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * His section 39: the WhatsApp / Reports and tools screen is deleted, and section 37 removes three Guide
 * cards. A build that passes while a dead reference remains is exactly what he does not want, so this test
 * reads the tree and fails if anything still points at what was removed: a route, a link, a query path, an
 * API endpoint, a string key or a fixture. It is a text scan on purpose: it catches the reference whoever
 * writes it, not only the call sites that happened to have a test.
 */

const ROOT = join(__dirname, '..', '..', '..');
const SELF = 'no-deleted-screen-references.test.ts';

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'build' || name === 'dist' || name === '.git' || name === 'coverage') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) files(full, out);
    else if (/\.(ts|tsx|json|dart|yml|yaml|css)$/.test(name) && name !== SELF) out.push(full);
  }
  return out;
}

/** What was removed, and what a reference to it looks like in a file. */
const GONE: readonly { what: string; pattern: RegExp }[] = [
  { what: 'the /reports route', pattern: /['"`]\/reports\b|path="reports"/ },
  { what: 'the Reports page component', pattern: /ProductivityPage/ },
  // A quoted path, so an import of a module folder is not mistaken for a call.
  { what: 'its API queries and endpoints', pattern: /['"`]\/productivity\/|['"`]\/setup-assistant|['"`]\/admin\/demo-data/ },
  { what: 'its string namespace', pattern: /\bproductivity\.(auditExport|whatsapp|imap|demo|setup|emailPaper|reports)\b/ },
  { what: 'its Guide cards', pattern: /guide\.entry\.(emailPaper|whatsapp)\b|entry\('(emailPaper|whatsapp)'/ },
  { what: 'the three useless Guide cards', pattern: /guide\.entry\.(scanForm|sso|transferPaper)\b|entry\('(scanForm|sso|transferPaper)'/ },
  // The services behind the deleted endpoints went in the next pass; nothing may import them again.
  { what: 'a deleted service module', pattern: /productivity\/(reports-service|demo-data|demo-tenant|whatsapp|whatsapp-deliveries|setup-assistant)\b/ },
  // Section 34.1: the Rules page is gone; the rule editor and the why panel live in the account
  // access screen now, so nothing may point at the old route, its component, its rows or its strings.
  { what: 'the /settings/rules route', pattern: /['"`]\/settings\/rules\b|path="settings\/rules"/ },
  { what: 'the Rules page component', pattern: /RulesPage\b/ },
  { what: 'its sidebar and hub rows', pattern: /nav\.rules\b|admin\.desc\.rules\b/ },
  { what: 'its page title and intro strings', pattern: /\brules\.(title|intro)\b/ },
];

describe('nothing points at what was deleted', () => {
  const tree = [...files(join(ROOT, 'web', 'src')), ...files(join(ROOT, 'backend', 'src'))];

  it('finds no reference to the deleted screen, its endpoints, its strings or the removed Guide cards', () => {
    const hits: string[] = [];
    for (const file of tree) {
      const text = readFileSync(file, 'utf8');
      for (const { what, pattern } of GONE) {
        const match = pattern.exec(text);
        if (match) hits.push(`${relative(ROOT, file)}: ${what} -> ${match[0]}`);
      }
    }
    expect(hits, hits.join('\n')).toEqual([]);
  });

  it('scans a tree big enough to be worth scanning', () => {
    // A guard that silently reads nothing passes for the wrong reason.
    expect(tree.length).toBeGreaterThan(300);
  });
});
