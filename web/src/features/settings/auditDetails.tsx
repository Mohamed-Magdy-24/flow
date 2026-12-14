import type { ReactNode } from 'react';
import type { TFunction } from 'i18next';
import type { AuditEntry } from '../../shared/api/types';
import { formatDateTime } from '../../shared/format';
import { DateText } from '../../shared/DateText';

/** Keys that never belong on the line: identifiers and hashes are noise, not a change. */
const HIDDEN_KEY = /(^id$|Id$|Ids$|Uuid$|uuid$|Hash$|hash|Thumbprint$|Secret$|checksum|By$)/;

/** Fields whose value is a document type code, which the reader knows by its name. */
const TYPE_KEYS = new Set(['type', 'typeCode', 'docType']);

/**
 * A key as words, for the field nobody has labelled yet: dueAt reads "Due at", returned_to_admin reads
 * "Returned to admin". The line is read by people, so an unlabelled field still reads as a phrase and
 * never as the identifier it came from - whatever route it took in, including inside a spread payload.
 */
export const humanise = (key: string): string =>
  key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());

/** The label a field is read by: its own label, or the same key as words. */
const labelOf = (t: TFunction, key: string): string => t(`audit.field.${key}`, { defaultValue: humanise(key) });

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v);
const isStructure = (v: unknown): boolean => v !== null && typeof v === 'object';

/** How many entries a structure holds, so the line can say so rather than print it. */
const sizeOf = (v: unknown): number => (Array.isArray(v) ? v.length : Object.keys(v as Record<string, unknown>).length);

/**
 * A primitive as words: a status or a type is a name, a date is a run, anything else is itself.
 *
 * A quantity stays in Western digits in both languages, by the convention the product settled: amounts,
 * counts and stage numbers read the same way everywhere, while dates are the one exception and take the
 * reader's own digits. So "المرحلة: 1 · الاستحقاق: ١٥‏/١٢‏/٢٠٢٦" is the rule working, not two behaviours
 * fighting: a reader can tell a date from a count because the two do not look alike. Do not localise the
 * numerals here - doing it in this line alone would put an EGP amount in Arabic-Indic on screen while the
 * printed sheet a supplier receives shows the same figure in Western digits.
 */
function primitive(v: unknown, t: TFunction, key: string | null): ReactNode {
  if (isDate(v)) return <DateText value={v} withTime />;
  const text = String(v);
  if (key && TYPE_KEYS.has(key)) return t(`docTypes.${text}`, { defaultValue: text });
  return t(`status.${text}`, { defaultValue: text });
}

/** The same value as plain text, for measuring the line against its cap. */
function primitiveText(v: unknown, t: TFunction, lang: string, key: string | null): string {
  if (isDate(v)) return formatDateTime(v, lang === 'ar' ? 'ar-EG' : 'en-GB').replace(/[\u200E\u200F]/g, '');
  const text = String(v);
  if (key && TYPE_KEYS.has(key)) return t(`docTypes.${text}`, { defaultValue: text });
  return t(`status.${text}`, { defaultValue: text });
}

/**
 * A value as the reader should meet it. A short list of plain words is worth spelling out; anything
 * else that is a structure is a count with the value behind a tooltip, because a JSON array with a
 * UUID in it is not a field name and must never be inlined.
 */
function valueNode(v: unknown, t: TFunction, key: string | null): ReactNode {
  if (!isStructure(v)) return primitive(v, t, key);
  const plain = Array.isArray(v) && v.every((x) => !isStructure(x)) && v.length <= 3;
  if (plain) return (v as unknown[]).map((x, i) => <span key={i}>{i > 0 ? '، ' : ''}{primitive(x, t, null)}</span>);
  return (
    <span title={JSON.stringify(v)} data-audit-structure="true">
      {t('audit.entryCount', { count: sizeOf(v), n: sizeOf(v) })}
    </span>
  );
}

function valueText(v: unknown, t: TFunction, lang: string, key: string | null): string {
  if (!isStructure(v)) return primitiveText(v, t, lang, key);
  const plain = Array.isArray(v) && v.every((x) => !isStructure(x)) && v.length <= 3;
  if (plain) return (v as unknown[]).map((x) => primitiveText(x, t, lang, null)).join('، ');
  return t('audit.entryCount', { count: sizeOf(v), n: sizeOf(v) });
}

/**
 * What changed, field by field, as nodes: every field carries the label a person reads, a date is its
 * own run inside the line, and a structure is a count rather than its serialisation.
 *
 * The ninety-character cap is applied to the text the line carries, and the line is shortened by
 * dropping whole pairs rather than by cutting a value or a date in half.
 */
export function detailsOf(row: AuditEntry, t: TFunction, lang: string): ReactNode {
  const src = row.after ?? row.before;
  if (!src) return '';
  const pairs = Object.entries(src as Record<string, unknown>).filter(([k, v]) => v !== null && v !== undefined && !HIDDEN_KEY.test(k));
  // Every value was null or hidden: the line is empty, not a crash on a pair that is not there.
  if (pairs.length === 0) return '';

  const kept: [string, unknown][] = [];
  let length = 0;
  for (const [k, v] of pairs) {
    const piece = `${labelOf(t, k)}: ${valueText(v, t, lang, k)}`;
    const next = length === 0 ? piece.length : length + 3 + piece.length;
    if (next > 90) break;
    kept.push([k, v]);
    length = next;
  }
  if (kept.length === 0) {
    // One pair longer than the cap on its own. A date is never cut: it is short, and a cut date is the
    // defect this line exists to avoid. Anything else is trimmed as text, which is what a long note wants.
    const [k, v] = pairs[0]!;
    const label = labelOf(t, k);
    if (isDate(v)) return <>{label}: {valueNode(v, t, k)}</>;
    return `${label}: ${valueText(v, t, lang, k).slice(0, Math.max(1, 90 - label.length - 2))}…`;
  }
  return (
    <>
      {kept.map(([k, v], i) => (
        <span key={k}>
          {i > 0 ? ' · ' : ''}
          {labelOf(t, k)}: {valueNode(v, t, k)}
        </span>
      ))}
      {kept.length < pairs.length ? '…' : ''}
    </>
  );
}
