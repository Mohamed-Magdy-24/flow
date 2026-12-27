import { createHash } from 'node:crypto';

/**
 * The bytes ETA signs. ETA hashes a canonical form of the document, not the JSON text: every
 * property name is upper-cased and quoted, every simple value is quoted as it was written, and an
 * array repeats its own name before each element
 * (sdk.invoicing.eta.gov.eg/document-serialization-approach/).
 *
 * The value is taken from the JSON text, not from a parsed object, because the algorithm keeps the
 * number exactly as the sender wrote it: "0.0" must not become "0". This is checked against ETA's
 * own published pair of files (one-doc.json and one-doc-serialized.json.txt) in the unit tests.
 */
export class CanonicalError extends Error {}

const WHITESPACE = ' \t\r\n';

function skip(text: string, at: number): number {
  let i = at;
  while (i < text.length && WHITESPACE.includes(text[i] as string)) i += 1;
  return i;
}

function quote(value: string): string {
  return `"${value}"`;
}

/** A JSON string token, decoded the way JSON decodes it (escapes included). */
function readString(text: string, at: number): { value: string; next: number } {
  if (text[at] !== '"') throw new CanonicalError('expected a string');
  let i = at + 1;
  let out = '';
  while (i < text.length) {
    const ch = text[i] as string;
    if (ch === '"') return { value: out, next: i + 1 };
    if (ch === '\\') {
      const esc = text[i + 1];
      if (esc === undefined) break;
      if (esc === 'u') {
        const hex = text.slice(i + 2, i + 6);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new CanonicalError('bad unicode escape');
        out += String.fromCharCode(Number.parseInt(hex, 16));
        i += 6;
        continue;
      }
      const map: {[key: string]: string} = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };
      const decoded = map[esc];
      if (decoded === undefined) throw new CanonicalError('bad escape');
      out += decoded;
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  throw new CanonicalError('unterminated string');
}

/** A number, true, false or null, kept exactly as written. */
function readScalar(text: string, at: number): { value: string; next: number } {
  const match = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(text.slice(at));
  if (!match) throw new CanonicalError(`unexpected value at ${at}`);
  return { value: match[0], next: at + match[0].length };
}

/** A string, number, true, false or null, already quoted for the canonical text. */
function readScalarOrString(text: string, at: number): { value: string; next: number } {
  const i = skip(text, at);
  if (text[i] === '"') {
    const string = readString(text, i);
    return { value: quote(string.value), next: string.next };
  }
  const scalar = readScalar(text, i);
  return { value: quote(scalar.value), next: scalar.next };
}

function serializeValue(text: string, at: number, name: string): { value: string; next: number } {
  const i = skip(text, at);
  const ch = text[i];
  if (ch === '{') {
    const body = serializeMembers(text, i);
    return { value: quote(name.toUpperCase()) + body.value, next: body.next };
  }
  if (ch === '[') {
    const parts: string[] = [quote(name.toUpperCase())];
    let j = i + 1;
    for (;;) {
      j = skip(text, j);
      const c = text[j];
      if (c === ']') return { value: parts.join(''), next: j + 1 };
      if (c === ',') {
        j += 1;
        continue;
      }
      if (c === '{') {
        const element = serializeMembers(text, j);
        parts.push(quote(name.toUpperCase()) + element.value);
        j = element.next;
        continue;
      }
      const element = readScalarOrString(text, j);
      parts.push(quote(name.toUpperCase()) + element.value);
      j = element.next;
    }
  }
  const scalar = readScalarOrString(text, i);
  return { value: quote(name.toUpperCase()) + scalar.value, next: scalar.next };
}

function serializeMembers(text: string, at: number): { value: string; next: number } {
  if (text[at] !== '{') throw new CanonicalError('expected an object');
  const parts: string[] = [];
  let i = at + 1;
  for (;;) {
    i = skip(text, i);
    const ch = text[i];
    if (ch === '}') return { value: parts.join(''), next: i + 1 };
    if (ch === ',') {
      i += 1;
      continue;
    }
    const key = readString(text, i);
    i = skip(text, key.next);
    if (text[i] !== ':') throw new CanonicalError('expected a colon');
    const member = serializeValue(text, i + 1, key.value);
    parts.push(member.value);
    i = member.next;
  }
}

/** The canonical text ETA hashes for one document. */
export function canonicalize(json: string): string {
  const start = skip(json, 0);
  if (json[start] !== '{') throw new CanonicalError('a document must be a JSON object');
  return serializeMembers(json, start).value;
}

/** SHA-256 of the canonical text, hex, which is what the signing token signs. */
export function canonicalHash(json: string): string {
  return createHash('sha256').update(canonicalize(json), 'utf8').digest('hex');
}
