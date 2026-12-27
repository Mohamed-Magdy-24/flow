/**
 * Reading an OData answer without assuming one dialect. An OData v4 service puts a collection under
 * `value`; OData v3, which is what NAV 2015 exposes, puts it under `results`. Dates come as ISO strings
 * in v4 and as the `\/Date(1388534400000)\/` form in v3. Both are read here, so one reader serves either
 * service and no entity set, field name or dialect is written into a caller.
 */

const V3_DATE = /^\/Date\((-?\d+)([+-]\d{4})?\)\/$/;

export interface ODataPage {
  records: {[key: string]: unknown}[];
  /** The service's own address for the next page, when it pages for us. */
  next: string | null;
}

export function readPage(body: unknown): ODataPage {
  const envelope = (body ?? {}) as {[key: string]: unknown};
  const collection = Array.isArray(envelope.value) ? envelope.value : Array.isArray(envelope.results) ? envelope.results : [];
  const records = collection.filter((x): x is {[key: string]: unknown} => typeof x === 'object' && x !== null && !Array.isArray(x));
  const nextValue = envelope['@odata.nextLink'] ?? envelope.__next;
  return { records, next: typeof nextValue === 'string' && nextValue.length > 0 ? nextValue : null };
}

/** A value at a dotted path, where a number picks an array element: `value.0.No`. */
export function valueAt(source: unknown, path: string): unknown {
  if (path.length === 0) return source;
  let current: unknown = source;
  for (const part of path.split('.')) {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current)) {
      const index = Number(part);
      current = Number.isInteger(index) ? current[index] : undefined;
      continue;
    }
    if (typeof current !== 'object') return undefined;
    current = (current as {[key: string]: unknown})[part];
  }
  return current;
}

/** A date a record carries, as YYYY-MM-DD, from either dialect; null when the value is not a date. */
export function isoDate(value: unknown): string | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  if (typeof value === 'number' && Number.isFinite(value)) {
    const fromEpoch = new Date(value);
    return Number.isNaN(fromEpoch.getTime()) ? null : fromEpoch.toISOString().slice(0, 10);
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const v3 = V3_DATE.exec(trimmed);
  if (v3) {
    const fromV3 = new Date(Number(v3[1]));
    return Number.isNaN(fromV3.getTime()) ? null : fromV3.toISOString().slice(0, 10);
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
}

/** The text of a value for a column that holds text: numbers and dates as the service wrote them. */
export function asText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value.length === 0 ? null : value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString();
  return null;
}
