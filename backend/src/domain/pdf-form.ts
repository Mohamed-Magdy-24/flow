/**
 * A paper form that arrived as a PDF: the fields found on it, where each one sits, and which
 * stage signs under which line. Detection produces this map; a person confirms it once on the
 * document type; every paper of that type then fills and signs at these exact coordinates.
 *
 * Coordinates are PDF points with the origin at the page's bottom-left, the PDF's own system,
 * so a value drawn at (x, y) lands on the printed line it belongs to in every viewer and on
 * the pre-printed sheet in the printer alike.
 */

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

/** Fills each field's normalized rectangle from its page size, when the page is known. */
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

/**
 * Where a signature image lands for a field, sized by the blank itself. A tall empty box
 * (the scanned "Manager" box) holds the mark inside it, scaled to the box with a strip at
 * the bottom for the signer's name; a writing line keeps the mark directly above the line
 * with the name under it. The mark never spills past the blank's width.
 */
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

/** One run of printed text with its baseline position, as read from the content stream. */
export interface TextRun {
  page: number;
  text: string;
  x: number;
  y: number;
  size: number;
}

/** A horizontal writing line (stroked, thin-filled, or typed underscores). */
export interface WritingLine {
  page: number;
  x: number;
  y: number;
  width: number;
}

/** A drawn rectangle: a field box, a checkbox, or a panel. */
export interface DrawnBox {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

const SIGNATURE_WORDS = /signature|sign\b|approved by|prepared by|received by|checked by|authori[sz]ed|توقيع|اعتماد|إعداد|استلام/i;
const DATE_WORDS = /\bdate\b|تاريخ/i;
const AMOUNT_WORDS = /amount|total|price|value|مبلغ|قيمة|إجمالي/i;

export function fieldKindForLabel(label: string): PdfFieldKind {
  if (SIGNATURE_WORDS.test(label)) return 'signature';
  if (DATE_WORDS.test(label)) return 'date';
  if (AMOUNT_WORDS.test(label)) return 'number';
  return 'text';
}

/** A payload key from a printed label: "Paid to:" -> "paidTo", the form schema's key shape. */
export function keyForLabel(label: string, fallback: string): string {
  const words = label.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (words.length === 0) return fallback;
  const camel = words[0]! + words.slice(1).map((w) => w[0]!.toUpperCase() + w.slice(1)).join('');
  return /^[a-z]/.test(camel) ? camel.slice(0, 48) : fallback;
}

function uniqueKey(base: string, used: Set<string>): string {
  let key = base;
  let n = 2;
  while (used.has(key)) key = `${base}_${n++}`;
  used.add(key);
  return key;
}

/** The nearest label for a blank: text ending just left of it on the same line, else below, else above. */
function labelFor(blank: { page: number; x: number; y: number; width: number }, runs: TextRun[]): string {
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

/**
 * Turns the geometry read off a flat form into fields: writing lines and empty boxes become
 * inputs named by their printed label, near-square boxes become checkboxes, and a blank whose
 * label asks for a signature becomes a signature field. Panels (boxes holding other boxes)
 * and boxes already carrying printed text are not fields.
 */
export function classifyFlatForm(runs: TextRun[], lines: WritingLine[], boxes: DrawnBox[]): PdfField[] {
  const fields: PdfField[] = [];
  const used = new Set<string>();
  const push = (f: Omit<PdfField, 'key' | 'kind'> & { label: string }) => {
    const kind = f.source === 'checkbox' ? 'checkbox' : fieldKindForLabel(f.label);
    fields.push({
      ...f,
      kind,
      key: uniqueKey(keyForLabel(f.label, `field_${fields.length + 1}`), used),
      ...(kind === 'signature' ? { roleCode: null } : {}),
    });
  };

  for (const box of boxes) {
    const nearSquare = box.width >= 6 && box.width <= 22 && Math.abs(box.width - box.height) <= 5;
    if (nearSquare) {
      const right = runs
        .filter((r) => r.page === box.page && Math.abs(r.y - box.y) <= 8 && r.x > box.x + box.width)
        .sort((a, b) => a.x - b.x)[0];
      push({ label: right?.text.trim() ?? 'Checkbox', page: box.page, x: box.x, y: box.y, width: box.width, height: box.height, source: 'checkbox' });
      continue;
    }
    if (box.width < 40 || box.height < 12 || box.height > 220) continue;
    const holdsBox = boxes.some(
      (o) => o !== box && o.page === box.page && o.x >= box.x && o.y >= box.y && o.x + o.width <= box.x + box.width && o.y + o.height <= box.y + box.height,
    );
    if (holdsBox) continue;
    const printedInside = runs.some(
      (r) => r.page === box.page && r.text.trim() && !/^_+$/.test(r.text.trim()) && r.x >= box.x && r.x <= box.x + box.width && r.y >= box.y && r.y <= box.y + box.height,
    );
    if (printedInside) continue;
    push({ label: labelFor(box, runs), page: box.page, x: box.x, y: box.y, width: box.width, height: box.height, source: 'box' });
  }

  for (const line of lines) {
    if (line.width < 36) continue;
    // A line that is a box's bottom edge is already a field.
    const boxEdge = fields.some((f) => f.page === line.page && Math.abs(f.y - line.y) <= 3 && line.x >= f.x - 3 && line.x <= f.x + f.width);
    if (boxEdge) continue;
    const label = labelFor(line, runs);
    push({ label, page: line.page, x: line.x, y: line.y, width: line.width, height: 16, source: 'line' });
  }

  return fields.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
}
