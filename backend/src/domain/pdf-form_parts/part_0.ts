export type PdfFieldKind = 'text' | 'number' | 'date' | 'checkbox' | 'signature';

export interface PdfField {
  /** Stable key the paper's payload carries the value under. */
  key: string;
  /** The words printed beside the blank, as found. */
  label: string;
  kind: PdfFieldKind;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** How the field was found: a real AcroForm widget, a writing line, a box, a checkbox, or OCR of a scan/photo. */
  source: 'acroform' | 'line' | 'box' | 'checkbox' | 'ocr';
  /** OCR proposals only: 0..1, how sure the scan reading is. A person confirms every proposal. */
  confidence?: number;
  /** The same rectangle normalized to the page (0..1, origin top-left), for overlays on a page image. */
  norm?: { x: number; y: number; width: number; height: number };
  /** Signature fields only: the stage role whose approver signs here. Null until mapped. */
  roleCode?: string | null;
  /** AcroForm fields only: the widget's own name, so its value can be set natively. */
  acroName?: string;
}

export interface PdfInspection {
  /** acroform: interactive fields exist. flat: printed blanks detected. scan: no text layer. */
  kind: 'acroform' | 'flat' | 'scan';
  pages: { width: number; height: number }[];
  fields: PdfField[];
  textChars: number;
  /** Scan only: the fields are OCR proposals from the page image, to confirm or adjust by hand. */
  ocr?: boolean;
}

export function withNorm(fields: PdfField[], pages: { width: number; height: number }[]): PdfField[] {
  return fields.map((f) => {
    const page = pages[f.page];
    if (!page || page.width <= 0 || page.height <= 0) return f;
    const round = (n: number) => Math.round(n * 10000) / 10000;
    return {
      ...f,
      norm: {
        x: round(f.x / page.width),
        y: round(1 - (f.y + f.height) / page.height),
        width: round(f.width / page.width),
        height: round(f.height / page.height),
      },
    };
  });
}

export interface SignaturePlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Where the signer's name goes: under the mark, inside the box when the box is tall enough. */
  nameY: number;
  nameCentered: boolean;
}

export function signaturePlacement(field: PdfField, imageAspect: number): SignaturePlacement {
  const aspect = imageAspect > 0 && Number.isFinite(imageAspect) ? imageAspect : 3;
  if (field.height >= 30) {
    const nameStrip = field.height >= 44 ? 14 : 4;
    const availWidth = Math.max(10, field.width - 8);
    const availHeight = Math.max(8, field.height - nameStrip - 4);
    const width = Math.min(availWidth, availHeight * aspect);
    const height = width / aspect;
    return {
      x: field.x + (field.width - width) / 2,
      y: field.y + nameStrip + Math.max(0, (availHeight - height) / 2),
      width,
      height,
      nameY: field.y + 3,
      nameCentered: true,
    };
  }
  const width = Math.min(field.width, 150);
  const height = Math.min(44, width / aspect);
  return { x: field.x, y: field.y + 3, width, height, nameY: field.y - 11, nameCentered: false };
}

export interface TextRun {
  page: number;
  text: string;
  x: number;
  y: number;
  size: number;
}

export interface WritingLine {
  page: number;
  x: number;
  y: number;
  width: number;
}

export interface DrawnBox {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const SIGNATURE_WORDS = /signature|sign\b|approved by|prepared by|received by|checked by|authori[sz]ed|توقيع|اعتماد|إعداد|استلام/i;

export const DATE_WORDS = /\bdate\b|تاريخ/i;

export const AMOUNT_WORDS = /amount|total|price|value|مبلغ|قيمة|إجمالي/i;

export function fieldKindForLabel(label: string): PdfFieldKind {
  if (SIGNATURE_WORDS.test(label)) return 'signature';
  if (DATE_WORDS.test(label)) return 'date';
  if (AMOUNT_WORDS.test(label)) return 'number';
  return 'text';
}

export function keyForLabel(label: string, fallback: string): string {
  const words = label.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (words.length === 0) return fallback;
  const camel = words[0]! + words.slice(1).map((w) => w[0]!.toUpperCase() + w.slice(1)).join('');
  return /^[a-z]/.test(camel) ? camel.slice(0, 48) : fallback;
}

export function uniqueKey(base: string, used: Set<string>): string {
  let key = base;
  let n = 2;
  while (used.has(key)) key = `${base}_${n++}`;
  used.add(key);
  return key;
}

export function labelFor(blank: { page: number; x: number; y: number; width: number }, runs: TextRun[]): string {
  const samePage = runs.filter((r) => r.page === blank.page && r.text.trim() && !/^_+$/.test(r.text.trim()));
  const left = samePage
    .filter((r) => Math.abs(r.y - blank.y) <= 6 && r.x < blank.x)
    .sort((a, b) => b.x - a.x)[0];
  if (left) return left.text.trim().replace(/[:：]\s*$/, '');
  const below = samePage
    .filter((r) => r.y < blank.y && blank.y - r.y <= 26 && r.x >= blank.x - 8 && r.x <= blank.x + blank.width)
    .sort((a, b) => b.y - a.y)[0];
  if (below) return below.text.trim().replace(/[:：]\s*$/, '');
  const above = samePage
    .filter((r) => r.y > blank.y && r.y - blank.y <= 30 && r.x >= blank.x - 8 && r.x <= blank.x + blank.width)
    .sort((a, b) => a.y - b.y)[0];
  return above ? above.text.trim().replace(/[:：]\s*$/, '') : '';
}
