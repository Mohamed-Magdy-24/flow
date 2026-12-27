import { PDFCheckBox, PDFDocument, PDFSignature, PDFTextField, StandardFonts, rgb } from 'pdf-lib';
import { classifyFlatForm, fieldKindForLabel, keyForLabel, signaturePlacement, withNorm, type DrawnBox, type PdfField, type PdfInspection, type TextRun, type WritingLine } from '../../../domain/pdf-form.js';
import { contentStreams } from './content-stream-tokens.js';
import { pageGeometry } from './page-geometry.js';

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

export const hasArabic = (text: string): boolean => /[\u0600-\u06ff]/.test(text);

export async function renderFilledPdf(
  template: Uint8Array,
  fields: PdfField[],
  values: {[key: string]: unknown},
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

export function needsArabicOverlay(fields: PdfField[], values: {[key: string]: unknown}): boolean {
  return fields.some((f) => f.kind !== 'signature' && hasArabic(String(values[f.key] ?? '')));
}
