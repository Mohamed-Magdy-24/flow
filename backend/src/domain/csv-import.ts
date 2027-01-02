import { normalizeEmail, normalizeFullName } from './identity-text.js';

/**
 * CSV import (#60): the pure half — headers, row shapes and cell safety.
 * The service adds what only the database knows (existing accounts,
 * departments, types, factories, the importer's own grants).
 *
 * Two kinds, deliberately narrow so an import can never widen anyone's
 * access: users arrive disabled with no role beyond the standard one and
 * no factory/type grants (those stay on the gated access screen, exactly
 * as a configuration import leaves a new account needing a password), and
 * papers arrive as the importer's own drafts through the ordinary create
 * path (type, factory and paper-right grants all still checked per row).
 * No password column exists: a password in a spreadsheet is a leaked
 * password, so the header is refused rather than read.
 */

export const CSV_IMPORT_MAX_ROWS = 500;
export const CSV_IMPORT_MAX_BYTES = 1_048_576;

export type CsvImportKind = 'users' | 'papers';

/** What one imported row ended as; report rows name it through these. */
export const CsvImportRowStatus = {
  Ready: 'ready',
  Created: 'created',
  Error: 'error',
} as const;
export type CsvImportRowStatus =
  (typeof CsvImportRowStatus)[keyof typeof CsvImportRowStatus];

export interface CsvRowError {
  /** 1-based line in the file, counting the header as line 1. */
  line: number;
  field: string;
  message: string;
}

export interface CsvUserRow {
  line: number;
  email: string;
  fullName: string;
  jobTitle: string;
  locale: 'en' | 'ar';
  siteCode: string | null;
  departmentName: string | null;
  warnings: string[];
}

export interface CsvPaperRow {
  line: number;
  typeCode: string;
  siteCode: string;
  summary: string;
  amount: string | null;
  currency: string | null;
  /** Form-field values from `field_<key>` columns, still text; the service
   * coerces numbers against the type's own form schema. */
  fields: { [key: string]: string };
  warnings: string[];
}

export interface ParsedCsv<T> {
  rows: T[];
  errors: CsvRowError[];
}

export const USER_HEADERS = ['email', 'full_name', 'job_title', 'locale', 'site_code', 'department_name'] as const;
const PAPER_HEADERS = ['type_code', 'site_code', 'summary', 'amount', 'currency'] as const;
const FIELD_HEADER = /^field_([a-z][a-zA-Z0-9]*)$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AMOUNT = /^\d{1,16}(\.\d{1,2})?$/;
const CURRENCY = /^[A-Z]{3}$/;

/**
 * Formula-injection safety for stored text (OWASP): a cell a spreadsheet
 * would run as a formula — leading =, +, -, @, | or %, after any tab/CR
 * padding — is stored with a leading apostrophe, the same neutralisation
 * the CSV export applies, so re-exporting the value can never execute it.
 * An apostrophe the file already carries as that escape is not doubled.
 */
export function formulaSafeText(raw: string): { text: string; neutralised: boolean } {
  const trimmed = raw.replace(/^[\t\r ]+/, '').trim();
  const unescaped = trimmed.startsWith("'") ? trimmed.slice(1) : trimmed;
  if (/^[=+@|%]/.test(unescaped) || /^-[^\d]/.test(unescaped) || unescaped === '-') {
    return { text: `'${unescaped}`, neutralised: true };
  }
  return { text: trimmed, neutralised: false };
}

function headerMap(kind: CsvImportKind, header: string[]): { index: Map<string, number>; errors: CsvRowError[] } {
  const allowed: readonly string[] = kind === 'users' ? USER_HEADERS : PAPER_HEADERS;
  const required = kind === 'users' ? ['email', 'full_name'] : ['type_code', 'site_code', 'summary'];
  const index = new Map<string, number>();
  const errors: CsvRowError[] = [];
  header.forEach((raw, i) => {
    const trimmed = raw.trim();
    const lower = trimmed.toLowerCase();
    if (!trimmed) return;
    // Form-field keys are camelCase (paymentMethod): the field_ prefix is
    // case-insensitive, the key after it keeps its case exactly.
    const fieldMatch = kind === 'papers' ? /^field_(.+)$/i.exec(trimmed) : null;
    const name = fieldMatch && FIELD_HEADER.test(`field_${fieldMatch[1]}`) ? `field_${fieldMatch[1]}` : lower;
    if (lower === 'password') {
      errors.push({ line: 1, field: lower, message: 'Passwords are never imported from a file; remove the password column' });
    } else if (allowed.includes(lower) || (fieldMatch && FIELD_HEADER.test(name))) {
      if (index.has(name)) errors.push({ line: 1, field: name, message: `Column ${name} appears twice` });
      else index.set(name, i);
    } else {
      errors.push({ line: 1, field: lower, message: `Unknown column ${lower}` });
    }
  });
  for (const name of required) {
    if (!index.has(name)) errors.push({ line: 1, field: name, message: `Missing required column ${name}` });
  }
  return { index, errors };
}

function cell(row: string[], index: Map<string, number>, name: string): string {
  const i = index.get(name);
  return i === undefined ? '' : (row[i] ?? '');
}

function safeCell(
  row: string[], index: Map<string, number>, name: string, line: number, max: number,
  errors: CsvRowError[], warnings: string[],
): string {
  const { text, neutralised } = formulaSafeText(cell(row, index, name));
  if (neutralised) warnings.push(`${name} looked like a spreadsheet formula and was stored as plain text`);
  if (text.length > max) errors.push({ line, field: name, message: `${name} is longer than ${max} characters` });
  return text;
}

/** Validates the shape of every user row; duplicates within the file are errors here. */
export function parseCsvUsers(table: string[][]): ParsedCsv<CsvUserRow> {
  const { index, errors } = headerMap('users', table[0] ?? []);
  const rows: CsvUserRow[] = [];
  const seen = new Set<string>();
  table.slice(1).forEach((row, n) => {
    const line = n + 2;
    const rowErrors: CsvRowError[] = [];
    const warnings: string[] = [];
    const email = normalizeEmail(cell(row, index, 'email'));
    if (!EMAIL.test(email) || email.length > 254) rowErrors.push({ line, field: 'email', message: 'Not a valid email address' });
    else if (seen.has(email)) rowErrors.push({ line, field: 'email', message: 'This email appears earlier in the file' });
    seen.add(email);
    const fullName = normalizeFullName(safeCell(row, index, 'full_name', line, 120, rowErrors, warnings));
    if (fullName.length < 2) rowErrors.push({ line, field: 'full_name', message: 'Full name is required' });
    const jobTitle = safeCell(row, index, 'job_title', line, 80, rowErrors, warnings);
    const localeRaw = cell(row, index, 'locale').trim().toLowerCase();
    if (localeRaw && localeRaw !== 'en' && localeRaw !== 'ar') {
      rowErrors.push({ line, field: 'locale', message: 'Locale must be en or ar' });
    }
    const siteCode = cell(row, index, 'site_code').trim() || null;
    const departmentName = safeCell(row, index, 'department_name', line, 120, rowErrors, warnings) || null;
    if (departmentName && !siteCode) {
      rowErrors.push({ line, field: 'department_name', message: 'A department needs its site_code to say which factory it belongs to' });
    }
    errors.push(...rowErrors);
    if (!rowErrors.length) {
      rows.push({ line, email, fullName, jobTitle, locale: localeRaw === 'ar' ? 'ar' : 'en', siteCode, departmentName, warnings });
    }
  });
  return { rows, errors };
}

/** Validates the shape of every paper row; type/factory/grant checks are the service's. */
export function parseCsvPapers(table: string[][]): ParsedCsv<CsvPaperRow> {
  const { index, errors } = headerMap('papers', table[0] ?? []);
  const rows: CsvPaperRow[] = [];
  table.slice(1).forEach((row, n) => {
    const line = n + 2;
    const rowErrors: CsvRowError[] = [];
    const warnings: string[] = [];
    const typeCode = cell(row, index, 'type_code').trim().toUpperCase();
    if (!typeCode || typeCode.length > 10) rowErrors.push({ line, field: 'type_code', message: 'Document type code is required' });
    const siteCode = cell(row, index, 'site_code').trim();
    if (!siteCode) rowErrors.push({ line, field: 'site_code', message: 'Factory code (site_code) is required' });
    const summary = safeCell(row, index, 'summary', line, 300, rowErrors, warnings);
    if (summary.length < 3) rowErrors.push({ line, field: 'summary', message: 'Summary must be at least 3 characters' });
    const amount = cell(row, index, 'amount').trim() || null;
    if (amount !== null && !AMOUNT.test(amount)) rowErrors.push({ line, field: 'amount', message: 'Amount must be a plain number like 1250.50' });
    const currencyRaw = cell(row, index, 'currency').trim().toUpperCase();
    if (currencyRaw && !CURRENCY.test(currencyRaw)) rowErrors.push({ line, field: 'currency', message: 'Currency must be a 3-letter code like EGP' });
    const fields: { [key: string]: string } = {};
    for (const [name, i] of index) {
      const match = FIELD_HEADER.exec(name);
      if (!match) continue;
      const { text, neutralised } = formulaSafeText(row[i] ?? '');
      if (neutralised) warnings.push(`${name} looked like a spreadsheet formula and was stored as plain text`);
      if (text) fields[match[1]!] = text;
    }
    errors.push(...rowErrors);
    if (!rowErrors.length) {
      rows.push({ line, typeCode, siteCode, summary, amount, currency: currencyRaw || null, fields, warnings });
    }
  });
  return { rows, errors };
}
