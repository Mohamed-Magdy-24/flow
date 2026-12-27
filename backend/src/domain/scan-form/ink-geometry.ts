export interface OcrWord {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

export interface GrayImage {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface PixelBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Share of dark pixels inside the border; a filled or photographic area is not a blank. */
  inkRatio: number;
}

export interface PixelLine {
  x: number;
  y: number;
  width: number;
}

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

export interface Segment {
  start: number;
  end: number;
  at: number;
  thickness: number;
}

export function segments(dark: (a: number, b: number) => boolean, along: number, across: number, minRun: number, maxThickness: number): Segment[] {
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

export interface Label {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}
