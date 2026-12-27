import { keyForLabel, type PdfField, type PdfFieldKind } from '../pdf-form.js';
import type { OcrWord, PixelBox, PixelLine, Label } from './ink-geometry.js';
import { groupLabels, scanFieldKind, labelForBlank, NAME_WORDS } from './label-grouping.js';

export function classifyScanPage(
  words: OcrWord[],
  boxes: PixelBox[],
  lines: PixelLine[],
  page: number,
  pagePt: { width: number; height: number },
  image: { width: number; height: number },
): PdfField[] {
  const labels = groupLabels(words);
  const fields: PdfField[] = [];
  const used = new Set<string>();
  const usedLabels = new Set<Label>();
  const sx = pagePt.width / image.width;
  const sy = pagePt.height / image.height;
  const round = (n: number) => Math.round(n * 100) / 100;
  const push = (rect: Omit<PixelBox, 'inkRatio'>, label: Label | null, source: PdfField['source'], confidence: number, forceKind?: PdfFieldKind) => {
    const text = label?.text ?? '';
    const kind = forceKind ?? scanFieldKind(text);
    const fallback = kind === 'signature' ? 'signature' : kind === 'checkbox' ? 'checkbox' : `field_${fields.length + 1}`;
    let key = keyForLabel(text, fallback);
    let n = 2;
    while (used.has(key)) key = `${keyForLabel(text, fallback)}_${n++}`;
    used.add(key);
    if (label) usedLabels.add(label);
    fields.push({
      key,
      label: text,
      kind,
      page,
      x: round(rect.x * sx),
      y: round(pagePt.height - (rect.y + rect.height) * sy),
      width: round(rect.width * sx),
      height: round(rect.height * sy),
      source,
      confidence: Math.round(Math.min(1, Math.max(0, confidence)) * 100) / 100,
      norm: {
        x: Math.round((rect.x / image.width) * 10000) / 10000,
        y: Math.round((rect.y / image.height) * 10000) / 10000,
        width: Math.round((rect.width / image.width) * 10000) / 10000,
        height: Math.round((rect.height / image.height) * 10000) / 10000,
      },
      ...(kind === 'signature' ? { roleCode: null } : {}),
    });
  };

  for (const box of boxes) {
    if (box.inkRatio > 0.12) continue;
    const nearSquare = box.width >= 10 && box.width <= 44 && Math.abs(box.width - box.height) <= 10;
    // A panel holding other boxes is a frame, not a blank.
    const holdsBox = boxes.some(
      (o) => o !== box && o.x > box.x && o.y > box.y && o.x + o.width < box.x + box.width && o.y + o.height < box.y + box.height,
    );
    if (holdsBox && !nearSquare) continue;
    const printedInside = labels.some(
      (l) => l.x >= box.x && l.x + l.width <= box.x + box.width && l.y >= box.y && l.y + l.height <= box.y + box.height,
    );
    if (printedInside && !nearSquare) continue;
    if (!nearSquare && (box.width < image.width * 0.07 || box.height < 18)) continue;
    const label = labelForBlank(box, box.height, labels, image.width);
    // An unlabeled wide box may be the signature box whose label OCR missed; a narrow
    // unlabeled one is likelier a logo frame or a photo border, so it is not proposed.
    if (!label && !nearSquare && box.width < image.width * 0.14) continue;
    push(box, label, nearSquare ? 'checkbox' : 'box', label ? 0.55 + (label.confidence / 100) * 0.4 : 0.35, nearSquare ? 'checkbox' : undefined);
  }

  for (const line of lines) {
    const label = labelForBlank(line, 4, labels, image.width);
    if (!label) continue;
    const heightPx = Math.max(20, label.height * 1.5);
    push({ x: line.x, y: line.y - heightPx, width: line.width, height: heightPx }, label, 'line', 0.5 + (label.confidence / 100) * 0.4);
  }

  // Strong labels with no blank found: propose the blank under the label, in clear space.
  for (const label of labels) {
    if (usedLabels.has(label)) continue;
    const kind = scanFieldKind(label.text);
    const strong = kind !== 'text' || NAME_WORDS.test(label.text);
    if (!strong) continue;
    const heightPx = kind === 'signature' ? label.height * 3.4 : label.height * 1.8;
    const widthPx = Math.min(image.width * 0.4, Math.max(label.width * 1.7, image.width * 0.2));
    const rect: PixelBox = { x: label.x, y: label.y + label.height + label.height * 0.35, width: widthPx, height: heightPx, inkRatio: 0 };
    if (rect.y + rect.height > image.height || rect.x + rect.width > image.width) continue;
    const collides = labels.some(
      (l) => l !== label && l.x < rect.x + rect.width && rect.x < l.x + l.width && l.y < rect.y + rect.height && rect.y < l.y + l.height,
    );
    if (collides) continue;
    push(rect, label, 'ocr', 0.3 + (label.confidence / 100) * 0.35);
  }

  return fields.sort((a, b) => b.y - a.y || a.x - b.x).slice(0, 120);
}
