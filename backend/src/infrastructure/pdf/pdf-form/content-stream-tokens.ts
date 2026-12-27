import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { type DrawnBox, type TextRun, type WritingLine } from '../../../domain/pdf-form.js';

export type Matrix = [number, number, number, number, number, number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4],
  m[4] * n[1] + m[5] * n[3] + n[5],
];

export const apply = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export function contentStreams(doc: PDFDocument, pageIndex: number): string {
  const page = doc.getPage(pageIndex);
  const contents = page.node.Contents();
  if (!contents) return '';
  const streams: PDFRawStream[] = [];
  const collect = (obj: unknown): void => {
    const looked = doc.context.lookup(obj as never);
    if (looked instanceof PDFRawStream) streams.push(looked);
    else if (looked instanceof PDFArray) for (let i = 0; i < looked.size(); i++) collect(looked.get(i));
  };
  collect(contents);
  return streams.map((s) => Buffer.from(decodePDFRawStream(s).decode()).toString('latin1')).join('\n');
}

export interface Token {
  kind: 'number' | 'name' | 'string' | 'hex' | 'op' | 'arrayStart' | 'arrayEnd';
  value: string;
}

export function tokenize(content: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < content.length) {
    const c = content[i]!;
    if (/\s/.test(c)) { i++; continue; }
    if (c === '%') { while (i < content.length && content[i] !== '\n') i++; continue; }
    if (c === '(') {
      let depth = 1; let text = ''; i++;
      while (i < content.length && depth > 0) {
        const ch = content[i]!;
        if (ch === '\\') {
          const next = content[i + 1] ?? '';
          const escapes: {[key: string]: string} = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
          if (/[0-7]/.test(next)) {
            const oct = content.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)![0];
            text += String.fromCharCode(parseInt(oct, 8));
            i += 1 + oct.length;
          } else {
            text += escapes[next] ?? next;
            i += 2;
          }
          continue;
        }
        if (ch === '(') depth++;
        if (ch === ')') { depth--; if (depth === 0) { i++; break; } }
        text += ch; i++;
      }
      tokens.push({ kind: 'string', value: text });
      continue;
    }
    if (c === '<' && content[i + 1] !== '<') {
      const end = content.indexOf('>', i);
      tokens.push({ kind: 'hex', value: content.slice(i + 1, end < 0 ? undefined : end).replace(/\s/g, '') });
      i = end < 0 ? content.length : end + 1;
      continue;
    }
    if (c === '[') { tokens.push({ kind: 'arrayStart', value: '[' }); i++; continue; }
    if (c === ']') { tokens.push({ kind: 'arrayEnd', value: ']' }); i++; continue; }
    if (c === '/') {
      const m = content.slice(i).match(/^\/[^\s/[\]<>(){}%]+/)!;
      tokens.push({ kind: 'name', value: m[0] });
      i += m[0].length;
      continue;
    }
    const word = content.slice(i).match(/^[^\s/[\]<>(){}%]+/)?.[0] ?? c;
    tokens.push({ kind: /^-?\d*\.?\d+$/.test(word) ? 'number' : 'op', value: word });
    i += word.length;
  }
  return tokens;
}

export const hexText = (hex: string): string => {
  const bytes = Buffer.from(hex.length % 2 ? `${hex}0` : hex, 'hex');
  // UTF-16BE with BOM is how most generators write non-Latin text.
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) out += String.fromCharCode(bytes.readUInt16BE(i));
    return out;
  }
  return bytes.toString('latin1');
};

export interface PageGeometry {
  runs: TextRun[];
  lines: WritingLine[];
  boxes: DrawnBox[];
}
