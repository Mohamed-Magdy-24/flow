import { fieldKindForLabel, keyForLabel, type PdfField, type PdfFieldKind } from './pdf-form.js';

/**
 * Reading a photographed or scanned paper form: the page image's own ink gives the empty
 * boxes and writing lines, OCR gives the printed labels with their word boxes, and the two
 * are matched by geometry - the "Manager" label over an empty box proposes a signature
 * field inside that box, sized by the box. Everything here is a proposal with a
 * confidence; a person confirms or adjusts the map before any paper uses it, because OCR
 * of a photo (glare, skew, faint print) is never exact.
 *
 * Coordinates in this file are image pixels with the origin at the top-left, the image's
 * own system. classifyScanPage converts its proposals to PDF points (origin bottom-left)
 * plus a normalized rectangle, the same map the digital form detection produces.
 */

/** One OCR word: its text, pixel box, and the engine's confidence (0..100). */
export interface OcrWord {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

/** A grayscale page image, 0 black to 255 white, row-major. */
export interface GrayImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** An empty rectangle found in the ink: a field box or a checkbox. */
export interface PixelBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Share of dark pixels inside the border; a filled or photographic area is not a blank. */
  inkRatio: number;
}

/** A horizontal writing line found in the ink. */
export interface PixelLine {
  x: number;
  y: number;
  width: number;
}

/** Otsu's threshold: the split that best separates ink from paper, clamped to sane bounds. */
export function otsuThreshold(image: GrayImage): number {
  const hist = new Array<number>(256).fill(0);
  for (const v of image.data) hist[v]!++;
  const total = image.data.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i]!;
  let sumB = 0;
  let weightB = 0;
  let best = 160;
  let bestVariance = -1;
  for (let t = 0; t < 256; t++) {
    weightB += hist[t]!;
    if (weightB === 0) continue;
    const weightF = total - weightB;
    if (weightF === 0) break;
    sumB += t * hist[t]!;
    const meanB = sumB / weightB;
    const meanF = (sum - sumB) / weightF;
    const variance = weightB * weightF * (meanB - meanF) ** 2;
    if (variance > bestVariance) {
      bestVariance = variance;
      best = t;
    }
  }
  return Math.min(210, Math.max(70, best));
}

interface Segment {
  start: number;
  end: number;
  at: number;
  thickness: number;
}

/**
 * Long straight ink runs along one axis, merged across the stroke's thickness. A printed
 * box edge or writing line is one long unbroken run; a row of text breaks into letters,
 * so runs shorter than minRun never become segments.
 */
function segments(dark: (a: number, b: number) => boolean, along: number, across: number, minRun: number, maxThickness: number): Segment[] {
  const found: Segment[] = [];
  for (let b = 0; b < across; b++) {
    let a = 0;
    while (a < along) {
      if (!dark(a, b)) {
        a++;
        continue;
      }
      let end = a;
      while (end + 1 < along && dark(end + 1, b)) end++;
      if (end - a + 1 >= minRun) {
        const prev = found.find(
          (s) => Math.abs(s.start - a) <= 3 && Math.abs(s.end - end) <= 3 && b - (s.at + s.thickness - 1) <= 1,
        );
        if (prev) prev.thickness++;
        else found.push({ start: a, end, at: b, thickness: 1 });
      }
      a = end + 1;
    }
  }
  return found.filter((s) => s.thickness <= maxThickness);
}

/**
 * The empty boxes and writing lines in a page image, from ink geometry alone: a box is a
 * pair of horizontal edges of the same span joined by vertical edges at both ends; a
 * horizontal edge that closes no box is a writing line.
 */
export function detectInkGeometry(image: GrayImage): { boxes: PixelBox[]; lines: PixelLine[] } {
  const { width: w, height: h, data } = image;
  if (w < 50 || h < 50 || data.length < w * h) return { boxes: [], lines: [] };
  const threshold = otsuThreshold(image);
  const dark = (x: number, y: number) => data[y * w + x]! <= threshold;
  const maxThickness = Math.max(5, Math.round(h * 0.008));
  const horizontal = segments(dark, w, h, Math.max(40, Math.round(w * 0.06)), maxThickness);
  const vertical = segments((y, x) => dark(x, y), h, w, Math.max(22, Math.round(h * 0.028)), maxThickness);

  const tol = Math.max(4, Math.round(w * 0.006));
  const boxes: PixelBox[] = [];
  const usedEdges = new Set<Segment>();
  for (const top of horizontal) {
    for (const bottom of horizontal) {
      if (bottom.at <= top.at) continue;
      const boxHeight = bottom.at - top.at;
      if (boxHeight < 16 || boxHeight > h * 0.5) continue;
      if (Math.abs(top.start - bottom.start) > tol || Math.abs(top.end - bottom.end) > tol) continue;
      const left = Math.min(top.start, bottom.start);
      const right = Math.max(top.end, bottom.end);
      const side = (x: number) =>
        vertical.some((v) => Math.abs(v.at - x) <= tol && v.start <= top.at + tol && v.end >= bottom.at - tol);
      if (!side(left) || !side(right)) continue;
      // Interior ink, border excluded: a blank is near-empty inside.
      let ink = 0;
      let area = 0;
      for (let y = top.at + 3; y < bottom.at - 2; y++) {
        for (let x = left + 3; x < right - 2; x++) {
          area++;
          if (dark(x, y)) ink++;
        }
      }
      boxes.push({ x: left, y: top.at, width: right - left + 1, height: bottom.at + bottom.thickness - top.at, inkRatio: area ? ink / area : 1 });
      usedEdges.add(top);
      usedEdges.add(bottom);
    }
  }
  // Double-printed borders and nested pairs yield near-identical boxes; keep the outermost.
  const deduped = boxes
    .sort((a, b) => b.width * b.height - a.width * a.height)
    .filter((box, i, all) => !all.slice(0, i).some((o) => Math.abs(o.x - box.x) <= tol && Math.abs(o.y - box.y) <= tol && Math.abs(o.width - box.width) <= tol * 2 && Math.abs(o.height - box.height) <= tol * 2));
  const lines = horizontal
    .filter((s) => !usedEdges.has(s) && s.end - s.start + 1 >= Math.max(50, w * 0.07))
    .map((s) => ({ x: s.start, y: s.at + s.thickness / 2, width: s.end - s.start + 1 }));
  return { boxes: deduped, lines };
}

/** A printed label: OCR words on one line, grouped, with the line's pixel box. */
interface Label {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

function groupLabels(words: OcrWord[]): Label[] {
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

/**
 * What a scanned label asks for. Role titles ("Manager", "Accountant", مدير, محاسب) over a
 * blank are signature blocks on approval papers, so they propose a signature the person
 * confirming the map can re-kind; "Manager name" stays a text field.
 */
const SCAN_SIGNATURE = /signature|sign here|approved|approval|manager|director|supervisor|accountant|cashier|chairman|officer|توقيع|اعتماد|مدير|محاسب|رئيس|مشرف|مسؤول|أمين/i;
const NAME_WORDS = /\bname\b|الاسم|اسم/i;

export function scanFieldKind(label: string): PdfFieldKind {
  if (NAME_WORDS.test(label) && !/signature|توقيع/i.test(label)) return 'text';
  if (SCAN_SIGNATURE.test(label)) return 'signature';
  return fieldKindForLabel(label);
}

const overlapsX = (a: { x: number; width: number }, b: { x: number; width: number }, slack: number) =>
  a.x <= b.x + b.width + slack && b.x <= a.x + a.width + slack;

/** The label printed for a blank: above a box, left of a line, or under a signature line. */
function labelForBlank(blank: PixelBox | PixelLine, blankHeight: number, labels: Label[], imageWidth: number): Label | null {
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

/**
 * Proposes the field map for one scanned page: every empty box and labeled writing line,
 * named and kinded by its printed label, plus a proposed blank under a strong label
 * (signature, date, amount, name) whose box or line the ink reading missed - glare eats
 * faint borders, and the label alone still says where the mark belongs.
 */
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
