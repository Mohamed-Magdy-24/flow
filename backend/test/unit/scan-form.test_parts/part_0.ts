import { describe, expect, it } from 'vitest';
import { classifyScanPage, detectInkGeometry, scanFieldKind, type GrayImage, type OcrWord } from '../../../src/domain/scan-form.js';

export function page(width = 1240, height = 1755): GrayImage & { rect: (x: number, y: number, w: number, h: number) => void; line: (x: number, y: number, w: number) => void } {
  const data = new Uint8Array(width * height).fill(255);
  const ink = (x: number, y: number) => {
    data[y * width + x] = 0;
  };
  return {
    width,
    height,
    data,
    rect(x, y, w, h) {
      for (let t = 0; t < 3; t++) {
        for (let i = 0; i < w; i++) {
          ink(x + i, y + t);
          ink(x + i, y + h - 1 - t);
        }
        for (let i = 0; i < h; i++) {
          ink(x + t, y + i);
          ink(x + w - 1 - t, y + i);
        }
      }
    },
    line(x, y, w) {
      for (let t = 0; t < 3; t++) for (let i = 0; i < w; i++) ink(x + i, y + t);
    },
  };
}

export const word = (text: string, x: number, y: number, width = 120, height = 30, confidence = 92): OcrWord => ({
  text,
  x,
  y,
  width,
  height,
  confidence,
});

export const A4 = { width: 595, height: 842 };

describe('ink geometry of a scanned page', () => {
  it('finds the empty box and the writing line, and nothing else', () => {
    const img = page();
    img.rect(124, 357, 419, 147);
    img.line(292, 675, 375);
    const { boxes, lines } = detectInkGeometry(img);
    expect(boxes).toHaveLength(1);
    expect(boxes[0]).toMatchObject({ x: 124, y: 357, width: 419, height: 147 });
    expect(boxes[0]!.inkRatio).toBeLessThan(0.01);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.x).toBe(292);
    expect(lines[0]!.width).toBe(375);
  });

  it('does not call a filled rectangle a blank', () => {
    const img = page();
    img.rect(100, 100, 400, 160);
    for (let y = 110; y < 250; y += 6) for (let x = 110; x < 490; x++) img.data[y * img.width + x] = 0;
    const { boxes } = detectInkGeometry(img);
    expect(boxes[0]!.inkRatio).toBeGreaterThan(0.12);
    const fields = classifyScanPage([word('Manager', 100, 50)], boxes, [], 0, A4, img);
    expect(fields.filter((f) => f.source === 'box')).toEqual([]);
  });
});

describe('proposing fields from OCR labels and ink', () => {
  it('puts a signature field inside the empty box under the Manager label', () => {
    const img = page();
    img.rect(124, 357, 419, 147);
    const { boxes, lines } = detectInkGeometry(img);
    const fields = classifyScanPage([word('Manager', 124, 300, 150)], boxes, lines, 0, A4, img);
    expect(fields).toHaveLength(1);
    const f = fields[0]!;
    expect(f).toMatchObject({ label: 'Manager', kind: 'signature', source: 'box', roleCode: null });
    // The box at pixels (124,357,419x147) on a 1240x1755 image of an A4 page.
    expect(f.x).toBeCloseTo(59.5, 0);
    expect(f.width).toBeCloseTo(201, 0);
    expect(f.height).toBeCloseTo(70.5, 0);
    expect(f.y).toBeCloseTo(600, 0);
    expect(f.norm!.x).toBeCloseTo(0.1, 2);
    expect(f.confidence).toBeGreaterThan(0.8);
  });

  it('reads Arabic labels: توقيع المدير over a box, المبلغ beside a line', () => {
    const img = page();
    img.rect(700, 357, 419, 147);
    img.line(292, 675, 375);
    const { boxes, lines } = detectInkGeometry(img);
    const fields = classifyScanPage(
      [word('توقيع', 980, 300, 90), word('المدير', 880, 300, 90), word('المبلغ', 124, 650, 110)],
      boxes,
      lines,
      0,
      A4,
      img,
    );
    const signature = fields.find((f) => f.kind === 'signature')!;
    expect(signature.source).toBe('box');
    expect(signature.label).toContain('توقيع');
    const amount = fields.find((f) => f.label.includes('المبلغ'))!;
    expect(amount.kind).toBe('number');
    expect(amount.source).toBe('line');
  });

  it('kinds date, amount and name labels, and keeps Manager name a text field', () => {
    expect(scanFieldKind('Date')).toBe('date');
    expect(scanFieldKind('التاريخ')).toBe('date');
    expect(scanFieldKind('Total amount')).toBe('number');
    expect(scanFieldKind('الإجمالي')).toBe('number');
    expect(scanFieldKind('Manager name')).toBe('text');
    expect(scanFieldKind('الاسم')).toBe('text');
    expect(scanFieldKind('Approved by')).toBe('signature');
    expect(scanFieldKind('اعتماد')).toBe('signature');
    expect(scanFieldKind('Accountant')).toBe('signature');
    expect(scanFieldKind('Notes')).toBe('text');
  });

  it('proposes a blank under a strong label whose border the ink reading missed', () => {
    const img = page();
    const fields = classifyScanPage([word('Signature', 124, 1200, 170)], [], [], 0, A4, img);
    expect(fields).toHaveLength(1);
    expect(fields[0]).toMatchObject({ kind: 'signature', source: 'ocr' });
    expect(fields[0]!.confidence).toBeLessThan(0.7);
    // Below the label in image space means a smaller PDF y than the label's baseline.
    expect(fields[0]!.y + fields[0]!.height).toBeLessThan(A4.height - (1200 / img.height) * A4.height);
  });

  it('does not propose a field for a heading or for printed text inside a panel', () => {
    const img = page();
    img.rect(80, 80, 1080, 300); // panel
    img.rect(124, 160, 419, 147); // a real blank inside it
    const { boxes, lines } = detectInkGeometry(img);
    const fields = classifyScanPage(
      [word('CASH', 500, 100, 90), word('VOUCHER', 610, 100, 140), word('Manager', 124, 120, 150)],
      boxes,
      lines,
      0,
      A4,
      img,
    );
    expect(fields).toHaveLength(1);
    expect(fields[0]!.kind).toBe('signature');
    expect(fields[0]!.source).toBe('box');
  });

  it('keeps a wide unlabeled box as a low-confidence proposal, drops a narrow one', () => {
    const img = page();
    img.rect(124, 357, 500, 147);
    img.rect(124, 700, 120, 90);
    const { boxes, lines } = detectInkGeometry(img);
    const fields = classifyScanPage([], boxes, lines, 0, A4, img);
    expect(fields).toHaveLength(1);
    expect(fields[0]!.label).toBe('');
    expect(fields[0]!.confidence).toBeLessThan(0.5);
  });
});
