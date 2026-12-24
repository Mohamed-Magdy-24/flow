import { describe, expect, it } from 'vitest';
import { signaturePlacement, type PdfField } from '../../src/domain/pdf-form.js';
import {
  classifyScanPage,
  detectInkGeometry,
  scanFieldKind,
  type GrayImage,
  type OcrWord,
} from '../../src/domain/scan-form.js';
import { imageToPdfTemplate, parsePgm, parseTesseractTsv } from '../../src/infrastructure/pdf/scan-ocr.js';
import { inspectPdf } from '../../src/infrastructure/pdf/pdf-form.js';

/** A blank white page image the test draws ink onto, like a scanned form. */
function page(width = 1240, height = 1755): GrayImage & { rect: (x: number, y: number, w: number, h: number) => void; line: (x: number, y: number, w: number) => void } {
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

const word = (text: string, x: number, y: number, width = 120, height = 30, confidence = 92): OcrWord => ({
  text,
  x,
  y,
  width,
  height,
  confidence,
});

const A4 = { width: 595, height: 842 };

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

describe('signature placement sized by the blank', () => {
  const field = (height: number): PdfField => ({
    key: 'manager',
    label: 'Manager',
    kind: 'signature',
    page: 0,
    x: 60,
    y: 600,
    width: 200,
    height,
    source: 'box',
    roleCode: 'manager',
  });

  it('fits the mark inside a tall box with the name strip below it', () => {
    const placed = signaturePlacement(field(70), 3);
    expect(placed.x).toBeGreaterThanOrEqual(60);
    expect(placed.x + placed.width).toBeLessThanOrEqual(260);
    expect(placed.y).toBeGreaterThanOrEqual(600 + 14);
    expect(placed.y + placed.height).toBeLessThanOrEqual(670);
    expect(placed.nameY).toBe(603);
    expect(placed.nameCentered).toBe(true);
  });

  it('keeps a writing-line signature above the line, name under it', () => {
    const placed = signaturePlacement(field(16), 3);
    expect(placed.y).toBe(603);
    expect(placed.width).toBe(150);
    expect(placed.nameY).toBe(589);
    expect(placed.nameCentered).toBe(false);
  });
});

describe('OCR tool output parsing', () => {
  it('parses tesseract TSV word rows and drops low-confidence noise', () => {
    const tsv = [
      'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
      '1\t1\t0\t0\t0\t0\t0\t0\t1240\t1755\t-1\t',
      '5\t1\t1\t1\t1\t1\t124\t300\t150\t30\t92.5\tManager',
      '5\t1\t1\t1\t1\t2\t300\t300\t40\t30\t12\t|',
    ].join('\n');
    expect(parseTesseractTsv(tsv)).toEqual([{ text: 'Manager', x: 124, y: 300, width: 150, height: 30, confidence: 92.5 }]);
  });

  it('parses a binary PGM and refuses anything else', () => {
    const header = Buffer.from('P5\n4 2\n255\n', 'latin1');
    const img = parsePgm(Buffer.concat([header, Buffer.from([0, 10, 20, 30, 40, 50, 60, 255])]));
    expect(img).toMatchObject({ width: 4, height: 2 });
    expect([...img!.data]).toEqual([0, 10, 20, 30, 40, 50, 60, 255]);
    expect(parsePgm(Buffer.from('not an image'))).toBeNull();
  });

  it('turns a photo into a one-page PDF template at the photo aspect', async () => {
    // A 2x3 PNG (signature fixture shape), standing in for a phone photo of a paper.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAYAAAC56t6BAAAAFElEQVR4nGNgYGBg+M8ABUMAA6sEAQ8F6V8AAAAASUVORK5CYII=',
      'base64',
    );
    const pdf = await imageToPdfTemplate(png, 'png');
    const inspection = await inspectPdf(pdf);
    expect(inspection.kind).toBe('scan');
    expect(inspection.pages).toHaveLength(1);
    expect(inspection.pages[0]!.height).toBeGreaterThan(inspection.pages[0]!.width);
  });
});
