import { describe, expect, it } from 'vitest';
import { arResources as ar } from './resources';

/**
 * Arabic screens must be Arabic. The resources are the layer where that is decided: if a value is
 * missing the screen silently falls back to English, which is how an Arabic user ended up handing a
 * supplier a sheet in English. Placeholders ({{name}}) are not words, and the acronyms below are
 * identifiers rather than prose, so both are allowed; anything else in Latin script fails.
 * The merged resources are checked, not the raw JSON, so the welcome/guide strings are covered too.
 */
const ALLOWED = new Set([
  'Flow', 'PDF', 'PNG', 'JPEG', 'WebP', 'JSON', 'CSV', 'ID', 'NAV', 'Navision', 'NavUserPassword',
  'zip', 'manifest', 'csv', 'file', 'title', 'reference', 'date', 'notes', 'amount', 'api',
  // Spreadsheet import (#60): the product name and file extension stay Latin.
  'Excel', 'xlsx',
  // CSV import column headers the person types exactly as written (#60).
  'summary', 'currency', 'email', 'locale', 'en', 'ar', 'key',
  // Email-to-paper body line the person types exactly as written (#55).
  'site', 'EMAIL_IMAP_ENABLED',
  // Single sign-on (#58): provider product names, the environment switch
  // the operator sets exactly as written, and the operator doc path.
  'Entra', 'Google', 'Workspace', 'Keycloak', 'OIDC_ENABLED', 'docs', 'SSO_OIDC.md',
  // WhatsApp delivery receipts (#63): the operator environment switches,
  // set exactly as written, like EMAIL_IMAP_ENABLED above.
  'WHATSAPP_APP_SECRET', 'WHATSAPP_WEBHOOK_VERIFY_TOKEN',
  // Paper sizes on the print sheet (his section 15), written as they are on the paper itself.
  'A4', 'A5',
]);

/**
 * A code or an acronym is an identifier, not a word: CDV, NAV, PDF, file names like manifest.csv, and the
 * key paths a person types into a template, paper.field.key, and snake_case column headers
 * like type_code. None of them are prose, so none of them are
 * translated - they stay Latin in both languages on purpose.
 */
const isIdentifier = (word: string): boolean =>
  /^[A-Z]{2,6}[0-9]*$/.test(word) || /^[a-z]+(\.[a-z]+)+$/.test(word) || /^[a-z]+(_[a-z]*)+$/.test(word);

function strings(node: unknown, path = ''): { path: string; value: string }[] {
  if (typeof node === 'string') return [{ path, value: node }];
  if (Array.isArray(node)) return node.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (node && typeof node === 'object') return Object.entries(node).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}

describe('the Arabic resources', () => {
  it('carry no English words, only placeholders and identifiers', () => {
    const offenders = strings(ar)
      .map(({ path, value }) => {
        const withoutPlaceholders = value.replace(/\{\{.*?\}\}/g, ' ');
        const words = (withoutPlaceholders.match(/[A-Za-z][A-Za-z0-9_.-]*/g) ?? []).map((w) => w.replace(/[.-]+$/, ''));
        return { path, words: words.filter((w) => !ALLOWED.has(w) && !isIdentifier(w)) };
      })
      .filter((x) => x.words.length > 0);
    expect(offenders, `Arabic values still in English: ${JSON.stringify(offenders.slice(0, 10))}`).toEqual([]);
  });
});
