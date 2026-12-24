import {
  PDFArray,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFSignature,
  PDFTextField,
  StandardFonts,
  decodePDFRawStream,
  rgb,
} from 'pdf-lib';
import {
  classifyFlatForm,
  fieldKindForLabel,
  keyForLabel,
  signaturePlacement,
  withNorm,
  type DrawnBox,
  type PdfField,
  type PdfInspection,
  type TextRun,
  type WritingLine,
} from '../../domain/pdf-form.js';

/**
 * Reading and writing a paper form that arrived as a PDF.
 *
 * Two kinds of form exist and they are read differently: an AcroForm carries interactive
 * widgets whose names and rectangles are exact; a flat form is printed blanks, read from the
 * page's own drawing and text operators (writing lines, empty boxes, checkboxes, typed
 * underscores) and classified against the labels printed beside them. A scan has no text
 * layer at all is a scan: OCR of the page image proposes its fields (scan-ocr.ts),
 * and a person confirms the proposal before it is used.
 *
 * Rendering draws each value at its field's coordinates and each approver's signature image
 * under the signature line mapped to their stage role. Inputs-only rendering starts from a
 * blank page of the same size instead of the template: the pre-printed sheet is already in
 * the printer, so only the entered data and signatures are printed, at the same coordinates,
 * shifted by the printer's calibration offset.
 */

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4],
  m[4] * n[1] + m[5] * n[3] + n[5],
];
const apply = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function contentStreams(doc: PDFDocument, pageIndex: number): string {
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

interface Token {
  kind: 'number' | 'name' | 'string' | 'hex' | 'op' | 'arrayStart' | 'arrayEnd';
  value: string;
}

function tokenize(content: string): Token[] {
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
          const escapes: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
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

const hexText = (hex: string): string => {
  const bytes = Buffer.from(hex.length % 2 ? `${hex}0` : hex, 'hex');
  // UTF-16BE with BOM is how most generators write non-Latin text.
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) out += String.fromCharCode(bytes.readUInt16BE(i));
    return out;
  }
  return bytes.toString('latin1');
};

interface PageGeometry {
  runs: TextRun[];
  lines: WritingLine[];
  boxes: DrawnBox[];
}

function pageGeometry(content: string, page: number): PageGeometry {
  const runs: TextRun[] = [];
  const lines: WritingLine[] = [];
  const boxes: DrawnBox[] = [];
  let ctm: Matrix = [...IDENTITY];
  const stack: Matrix[] = [];
  let textMatrix: Matrix = [...IDENTITY];
  let lineMatrix: Matrix = [...IDENTITY];
  let fontSize = 10;
  let path: [number, number][] = [];
  let operands: Token[] = [];
  let arrayDepth = 0;
  let arrayStrings: string[] = [];

  const nums = (): number[] => operands.filter((t) => t.kind === 'number').map((t) => Number(t.value));
  const showText = (text: string) => {
    if (!text) return;
    const m = multiply(textMatrix, ctm);
    const [x, y] = apply(m, 0, 0);
    runs.push({ page, text, x, y, size: fontSize });
    if (/_{3,}/.test(text)) {
      // A typed underscore run is a writing line; its width follows the glyph advance.
      const start = text.indexOf('_');
      const underscores = text.match(/_+/g)!.reduce((a, b) => (b.length > a.length ? b : a));
      lines.push({ page, x: x + start * fontSize * 0.55, y, width: underscores.length * fontSize * 0.55 });
    }
    textMatrix = multiply([1, 0, 0, 1, text.length * fontSize * 0.5, 0], textMatrix);
  };

  for (const token of tokenize(content)) {
    if (token.kind === 'arrayStart') { arrayDepth++; arrayStrings = []; continue; }
    if (token.kind === 'arrayEnd') {
      arrayDepth--;
      if (arrayDepth === 0) operands.push({ kind: 'string', value: arrayStrings.join('') });
      continue;
    }
    if (arrayDepth > 0) {
      if (token.kind === 'string') arrayStrings.push(token.value);
      if (token.kind === 'hex') arrayStrings.push(hexText(token.value));
      continue;
    }
    if (token.kind !== 'op') { operands.push(token); continue; }
    const op = token.value;
    const n = nums();
    switch (op) {
      case 'q': stack.push([...ctm]); break;
      case 'Q': ctm = stack.pop() ?? [...IDENTITY]; break;
      case 'cm': if (n.length >= 6) ctm = multiply(n.slice(0, 6) as Matrix, ctm); break;
      case 'BT': textMatrix = [...IDENTITY]; lineMatrix = [...IDENTITY]; break;
      case 'Tf': if (n.length >= 1) fontSize = n[n.length - 1]!; break;
      case 'Tm': if (n.length >= 6) { textMatrix = n.slice(0, 6) as Matrix; lineMatrix = [...textMatrix]; } break;
      case 'Td': case 'TD':
        if (n.length >= 2) {
          lineMatrix = multiply([1, 0, 0, 1, n[0]!, n[1]!], lineMatrix);
          textMatrix = [...lineMatrix];
        }
        break;
      case 'Tj': case "'": case '"': {
        const s = [...operands].reverse().find((t) => t.kind === 'string' || t.kind === 'hex');
        if (s) showText(s.kind === 'hex' ? hexText(s.value) : s.value);
        break;
      }
      case 'TJ': {
        const s = [...operands].reverse().find((t) => t.kind === 'string');
        if (s) showText(s.value);
        break;
      }
      case 'm': if (n.length >= 2) path = [apply(ctm, n[0]!, n[1]!)]; break;
      case 'l': if (n.length >= 2) path.push(apply(ctm, n[0]!, n[1]!)); break;
      case 're':
        if (n.length >= 4) {
          const [x, y] = apply(ctm, n[0]!, n[1]!);
          const [x2, y2] = apply(ctm, n[0]! + n[2]!, n[1]! + n[3]!);
          boxes.push({ page, x: Math.min(x, x2), y: Math.min(y, y2), width: Math.abs(x2 - x), height: Math.abs(y2 - y) });
        }
        break;
      case 'h': if (path.length > 0) path.push(path[0]!); break;
      case 'S': case 's': case 'f': case 'f*': case 'B': case 'b': {
        // A closed path of straight segments is a drawn rectangle (how generators draw boxes).
        if (path.length >= 4) {
          const xs = path.map((pt) => pt[0]);
          const ys = path.map((pt) => pt[1]);
          const width = Math.max(...xs) - Math.min(...xs);
          const height = Math.max(...ys) - Math.min(...ys);
          const closed = Math.abs(path[0]![0] - path[path.length - 1]![0]) <= 1 && Math.abs(path[0]![1] - path[path.length - 1]![1]) <= 1;
          if (closed && width >= 5 && height >= 5) {
            boxes.push({ page, x: Math.min(...xs), y: Math.min(...ys), width, height });
            path = [];
            break;
          }
        }
        for (let i = 1; i < path.length; i++) {
          const [x1, y1] = path[i - 1]!;
          const [x2, y2] = path[i]!;
          if (Math.abs(y2 - y1) <= 1.5 && Math.abs(x2 - x1) >= 20) {
            lines.push({ page, x: Math.min(x1, x2), y: y1, width: Math.abs(x2 - x1) });
          }
        }
        path = [];
        break;
      }
      case 'n': path = []; break;
      default: break;
    }
    operands = [];
  }
  // Thin filled rectangles are writing lines drawn as fills.
  for (const box of boxes) {
    if (box.height <= 2 && box.width >= 30) lines.push({ page: box.page, x: box.x, y: box.y, width: box.width });
  }
  return { runs, lines, boxes: boxes.filter((b) => b.height > 2) };
}

/** Reads a PDF form: AcroForm widgets exactly, flat blanks by geometry, scans honestly. */
export async function inspectPdf(bytes: Uint8Array): Promise<PdfInspection> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = doc.getPages().map((p) => p.getSize());
  const pageIndexByRef = new Map(doc.getPages().map((p, i) => [p.ref.toString(), i]));

  const acroFields: PdfField[] = [];
  const used = new Set<string>();
  for (const field of doc.getForm().getFields()) {
    const name = field.getName();
    for (const widget of field.acroField.getWidgets()) {
      const rect = widget.getRectangle();
      const pageRef = widget.P()?.toString();
      const page = pageRef !== undefined && pageIndexByRef.has(pageRef) ? pageIndexByRef.get(pageRef)! : 0;
      const kind = field instanceof PDFSignature
        ? 'signature'
        : field instanceof PDFCheckBox
          ? 'checkbox'
          : fieldKindForLabel(name.replace(/[._-]+/g, ' '));
      const base = keyForLabel(name.split('.').pop() ?? name, `field_${acroFields.length + 1}`);
      let key = base;
      let suffix = 2;
      while (used.has(key)) key = `${base}_${suffix++}`;
      used.add(key);
      acroFields.push({
        key,
        label: name.split('.').pop() ?? name,
        kind,
        page,
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        source: 'acroform',
        acroName: name,
        ...(kind === 'signature' ? { roleCode: null } : {}),
      });
    }
  }
  if (acroFields.length > 0) return { kind: 'acroform', pages, fields: withNorm(acroFields, pages), textChars: 0 };

  const runs: TextRun[] = [];
  const lines: WritingLine[] = [];
  const boxes: DrawnBox[] = [];
  for (let i = 0; i < pages.length; i++) {
    const geometry = pageGeometry(contentStreams(doc, i), i);
    runs.push(...geometry.runs);
    lines.push(...geometry.lines);
    boxes.push(...geometry.boxes);
  }
  const textChars = runs.reduce((sum, r) => sum + r.text.trim().length, 0);
  if (textChars < 8) return { kind: 'scan', pages, fields: [], textChars };
  return { kind: 'flat', pages, fields: withNorm(classifyFlatForm(runs, lines, boxes), pages), textChars };
}

export interface SignatureStamp {
  /** The stage role that signed; matched against signature fields mapped to that role. */
  roleCode: string;
  signerName: string;
  mime: string;
  bytes: Uint8Array;
}

export interface RenderOptions {
  /** full: the template with values on it. inputs: blank pages, values only, for pre-printed stock. */
  mode: 'full' | 'inputs';
  /** Printer alignment calibration, in PDF points, applied to every drawn value and signature. */
  offsetX?: number;
  offsetY?: number;
}

const hasArabic = (text: string): boolean => /[\u0600-\u06ff]/.test(text);

/**
 * Renders the filled, signed paper. Values sit on their lines; each signature image sits
 * directly above its mapped line with the signer's name under it. AcroForm values are set
 * natively and flattened so no viewer can show them blank or edit them afterwards.
 */
export async function renderFilledPdf(
  template: Uint8Array,
  fields: PdfField[],
  values: Record<string, unknown>,
  signatures: SignatureStamp[],
  options: RenderOptions,
): Promise<Uint8Array> {
  const offsetX = options.offsetX ?? 0;
  const offsetY = options.offsetY ?? 0;
  const source = await PDFDocument.load(template, { ignoreEncryption: true });
  const doc = options.mode === 'full' ? source : await PDFDocument.create();
  if (options.mode === 'inputs') {
    for (const page of source.getPages()) doc.addPage([page.getSize().width, page.getSize().height]);
  }
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.05, 0.1, 0.35);

  if (options.mode === 'full') {
    const form = doc.getForm();
    for (const field of fields) {
      if (!field.acroName) continue;
      const value = values[field.key];
      if (value === undefined || value === null || value === '') continue;
      try {
        if (field.kind === 'checkbox') {
          if (value === true || value === 'true') form.getCheckBox(field.acroName).check();
        } else if (!hasArabic(String(value))) {
          const textField = form.getFieldMaybe(field.acroName);
          if (textField instanceof PDFTextField) textField.setText(String(value));
        }
      } catch {
        // A widget that refuses its value falls through to drawing at its rectangle below.
      }
    }
    try {
      form.flatten();
    } catch {
      // Flattening is best-effort; drawn values below still land at the same coordinates.
    }
  }

  // One queue per role, in the order the stages signed: when two stages of the same role
  // signed (a preparer and a checker, both accountants), each signature line mapped to
  // that role takes the next signer's mark instead of every line showing the last one.
  const signaturesByRole = new Map<string, SignatureStamp[]>();
  for (const stamp of signatures) {
    const queue = signaturesByRole.get(stamp.roleCode) ?? [];
    queue.push(stamp);
    signaturesByRole.set(stamp.roleCode, queue);
  }
  for (const field of fields) {
    const page = doc.getPage(field.page);
    if (!page) continue;
    const x = field.x + offsetX;
    const y = field.y + offsetY;
    if (field.kind === 'signature') {
      const stamp = field.roleCode ? signaturesByRole.get(field.roleCode)?.shift() : undefined;
      if (!stamp) continue;
      const image = stamp.mime.includes('png') ? await doc.embedPng(stamp.bytes) : await doc.embedJpg(stamp.bytes);
      // Sized by the blank: inside a tall box, above a writing line (see signaturePlacement).
      const placed = signaturePlacement(field, image.width / image.height);
      page.drawImage(image, { x: placed.x + offsetX, y: placed.y + offsetY, width: placed.width, height: placed.height });
      const nameX = placed.nameCentered
        ? x + Math.max(0, (field.width - bold.widthOfTextAtSize(stamp.signerName, 8)) / 2)
        : x;
      page.drawText(stamp.signerName, { x: nameX, y: placed.nameY + offsetY, size: 8, font: bold, color: ink });
      continue;
    }
    const value = values[field.key];
    if (value === undefined || value === null || value === '') continue;
    if (field.kind === 'checkbox') {
      if (value === true || value === 'true') {
        page.drawText('X', { x: x + field.width / 2 - 4, y: y + 2, size: Math.min(12, field.height), font: bold, color: ink });
      }
      continue;
    }
    const text = String(value);
    if (hasArabic(text)) {
      // Standard fonts carry no Arabic glyphs; the value is drawn by the overlay renderer
      // in the service layer, never as blank boxes here.
      continue;
    }
    let size = Math.min(11, Math.max(8, field.height * 0.62));
    while (size > 6.5 && font.widthOfTextAtSize(text, size) > field.width - 4) size -= 0.5;
    page.drawText(text, { x: x + 2, y: y + Math.max(2.5, field.height * 0.22), size, font, color: ink });
  }
  return doc.save();
}

/** True when any value needs the browser-shaped Arabic overlay instead of standard-font drawing. */
export function needsArabicOverlay(fields: PdfField[], values: Record<string, unknown>): boolean {
  return fields.some((f) => f.kind !== 'signature' && hasArabic(String(values[f.key] ?? '')));
}

export { PDFDict, PDFName };

const escHtml = (v: string): string =>
  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/**
 * Arabic values, shaped by the browser: an HTML overlay per page with each value positioned
 * at its field coordinates, printed to PDF by the same headless Chrome the voucher uses, then
 * merged onto the rendered paper. Standard PDF fonts have no Arabic glyphs and no shaping,
 * so drawing Arabic directly would print disconnected letters or blanks.
 */
export async function overlayArabicValues(
  rendered: Uint8Array,
  fields: PdfField[],
  values: Record<string, unknown>,
  chrome: { chromePath: string; chromeNoSandbox: boolean },
  options: RenderOptions,
  htmlToPdf: (html: string, chromePath: string, opts: { noSandbox?: boolean }) => Promise<Buffer>,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(rendered);
  const offsetX = options.offsetX ?? 0;
  const offsetY = options.offsetY ?? 0;
  for (let pageIndex = 0; pageIndex < doc.getPageCount(); pageIndex++) {
    const pageFields = fields.filter(
      (f) => f.page === pageIndex && f.kind !== 'signature' && f.kind !== 'checkbox' && hasArabic(String(values[f.key] ?? '')),
    );
    if (pageFields.length === 0) continue;
    const { width, height } = doc.getPage(pageIndex).getSize();
    const positioned = pageFields
      .map((f) => {
        const left = f.x + offsetX;
        const top = height - (f.y + offsetY) - f.height;
        return `<div dir="rtl" style="position:absolute;left:${left}pt;top:${top}pt;width:${f.width}pt;height:${f.height}pt;font-size:11pt;line-height:${f.height}pt;color:#0d1a59;overflow:hidden;white-space:nowrap;text-align:right">${escHtml(String(values[f.key]))}</div>`;
      })
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>@page{size:${width}pt ${height}pt;margin:0}body{margin:0;font-family:'Segoe UI',Tahoma,Arial,sans-serif;position:relative;width:${width}pt;height:${height}pt}</style></head><body>${positioned}</body></html>`;
    const overlayBytes = await htmlToPdf(html, chrome.chromePath, { noSandbox: chrome.chromeNoSandbox });
    const [embedded] = await doc.embedPdf(overlayBytes);
    if (embedded) doc.getPage(pageIndex).drawPage(embedded, { x: 0, y: 0, width, height });
  }
  return doc.save();
}
