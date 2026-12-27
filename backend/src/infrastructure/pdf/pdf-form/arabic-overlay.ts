import { PDFDocument } from 'pdf-lib';
import { type PdfField } from '../../../domain/pdf-form.js';
import { hasArabic } from './pdf-inspection-and-rendering.js';
import type { RenderOptions } from './pdf-inspection-and-rendering.js';

export const escHtml = (v: string): string =>
  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export async function overlayArabicValues(
  rendered: Uint8Array,
  fields: PdfField[],
  values: {[key: string]: unknown},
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
