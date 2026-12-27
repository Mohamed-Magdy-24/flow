import { fieldKindForLabel, type PdfFieldKind } from '../pdf-form.js';
import type { OcrWord, Label, PixelBox, PixelLine } from './ink-geometry.js';

export function groupLabels(words: OcrWord[]): Label[] {
  const usable = words.filter((wd) => wd.text.trim() && /[\p{L}\p{N}]/u.test(wd.text));
  const rows: OcrWord[][] = [];
  for (const word of [...usable].sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2) || a.x - b.x)) {
    const center = word.y + word.height / 2;
    const row = rows.find((r) => {
      const c = r[0]!.y + r[0]!.height / 2;
      return Math.abs(c - center) <= Math.max(r[0]!.height, word.height) * 0.6;
    });
    if (row) row.push(word);
    else rows.push([word]);
  }
  const labels: Label[] = [];
  for (const row of rows) {
    const sorted = row.sort((a, b) => a.x - b.x);
    // A wide gap on one printed line is two labels ("Approved by:    Date:"), not one.
    let group: OcrWord[] = [sorted[0]!];
    const flush = () => {
      const x = Math.min(...group.map((g) => g.x));
      const y = Math.min(...group.map((g) => g.y));
      labels.push({
        text: group.map((g) => g.text.trim()).join(' ').replace(/[:：]\s*$/, ''),
        x,
        y,
        width: Math.max(...group.map((g) => g.x + g.width)) - x,
        height: Math.max(...group.map((g) => g.y + g.height)) - y,
        confidence: group.reduce((s, g) => s + g.confidence, 0) / group.length,
      });
    };
    for (const word of sorted.slice(1)) {
      const prev = group[group.length - 1]!;
      if (word.x - (prev.x + prev.width) > Math.max(48, prev.height * 3)) {
        flush();
        group = [word];
      } else group.push(word);
    }
    flush();
  }
  return labels;
}

export const SCAN_SIGNATURE = /signature|sign here|approved|approval|manager|director|supervisor|accountant|cashier|chairman|officer|توقيع|اعتماد|مدير|محاسب|رئيس|مشرف|مسؤول|أمين/i;

export const NAME_WORDS = /\bname\b|الاسم|اسم/i;

export function scanFieldKind(label: string): PdfFieldKind {
  if (NAME_WORDS.test(label) && !/signature|توقيع/i.test(label)) return 'text';
  if (SCAN_SIGNATURE.test(label)) return 'signature';
  return fieldKindForLabel(label);
}

export const overlapsX = (a: { x: number; width: number }, b: { x: number; width: number }, slack: number) =>
  a.x <= b.x + b.width + slack && b.x <= a.x + a.width + slack;

export function labelForBlank(blank: PixelBox | PixelLine, blankHeight: number, labels: Label[], imageWidth: number): Label | null {
  let best: { label: Label; score: number } | null = null;
  for (const label of labels) {
    const labelBottom = label.y + label.height;
    const labelRight = label.x + label.width;
    const blankBottom = blank.y + blankHeight;
    const candidates: number[] = [];
    // Above: the "Manager" over its box. Preferred for boxes.
    if (labelBottom <= blank.y + 4 && blank.y - labelBottom <= label.height * 2.4 + 20 && overlapsX(label, blank, 12)) {
      candidates.push(blank.y - labelBottom + (blankHeight > 20 ? 0 : 14));
    }
    // Left, on the same line: "Amount: ______".
    const centerGap = Math.abs(label.y + label.height / 2 - (blank.y + blankHeight / 2));
    if (labelRight <= blank.x + 4 && blank.x - labelRight <= imageWidth * 0.3 && centerGap <= Math.max(label.height, blankHeight) * 0.9) {
      candidates.push(blank.x - labelRight + centerGap + (blankHeight > 20 ? 14 : 0));
    }
    // Below: the caption under a signature line.
    if (label.y >= blankBottom - 4 && label.y - blankBottom <= label.height * 2 + 16 && overlapsX(label, blank, 12)) {
      candidates.push(label.y - blankBottom + 10);
    }
    // Right of a small box: a checkbox's caption.
    if (blank.width <= 40 && label.x >= blank.x + blank.width - 4 && label.x - (blank.x + blank.width) <= 60 && centerGap <= label.height) {
      candidates.push(label.x - (blank.x + blank.width));
    }
    for (const score of candidates) {
      if (!best || score < best.score) best = { label, score };
    }
  }
  return best?.label ?? null;
}
