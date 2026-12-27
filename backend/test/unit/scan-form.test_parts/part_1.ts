import { describe, expect, it } from 'vitest';
import { signaturePlacement, type PdfField } from '../../../src/domain/pdf-form.js';
import { imageToPdfTemplate, parsePgm, parseTesseractTsv } from '../../../src/infrastructure/pdf/scan-ocr.js';
import { inspectPdf } from '../../../src/infrastructure/pdf/pdf-form.js';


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
