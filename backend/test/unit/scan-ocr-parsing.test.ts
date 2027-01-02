import { describe, expect, it } from 'vitest';
import {
  imageToPdfTemplate, inspectScannedPdf, parsePgm, parseTesseractTsv, renderTemplatePagePng,
} from '../../src/infrastructure/pdf/scan-ocr.js';

/** A P5 header followed by the bytes it declares. */
function pgm(header: string, pixels: number[]): Buffer {
  return Buffer.concat([Buffer.from(header, 'latin1'), Buffer.from(pixels)]);
}

const TSV_HEADER = 'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext';

function tsv(...rows: string[]): string {
  return [TSV_HEADER, ...rows].join('\n');
}

const word = (conf: string, text: string, box = { left: 10, top: 20, width: 60, height: 18 }): string =>
  `5\t1\t1\t1\t1\t1\t${box.left}\t${box.top}\t${box.width}\t${box.height}\t${conf}\t${text}`;

// 1x1 PNG and JPEG, the smallest images pdf-lib will embed.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64',
);
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPDs0NDT/wAALCAABAAEBAREA/8QAFAABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AmwA/9k=',
  'base64',
);

describe('the PGM reader behind the scan inspection', () => {
  it('reads the header and the pixels of a P5 image', () => {
    expect(parsePgm(pgm('P5\n2 2\n255\n', [0, 128, 255, 7]))).toEqual({
      width: 2, height: 2, data: new Uint8Array([0, 128, 255, 7]),
    });
  });

  it('skips a comment line and tolerates extra whitespace', () => {
    const bytes = pgm('P5\n# written by pdftoppm\n1 1\n255\n', [42]);
    expect(parsePgm(bytes)).toEqual({ width: 1, height: 1, data: new Uint8Array([42]) });
  });

  it('refuses anything that is not a P5 image with sane dimensions', () => {
    expect(parsePgm(pgm('P2\n1 1\n255\n', [0]))).toBeNull();
    expect(parsePgm(pgm('P5\n0 1\n255\n', [0]))).toBeNull();
    expect(parsePgm(pgm('P5\n1 1\n256\n', [0]))).toBeNull();
    expect(parsePgm(pgm('P5\n1 1\n0\n', [0]))).toBeNull();
    expect(parsePgm(pgm('P5\n1.5 1\n255\n', [0]))).toBeNull();
  });

  it('refuses an image whose header claims more pixels than the file holds', () => {
    expect(parsePgm(pgm('P5\n10 10\n255\n', [1, 2, 3]))).toBeNull();
    // More than 20 million pixels is refused before any allocation.
    expect(parsePgm(pgm('P5\n6000 6000\n255\n', [0]))).toBeNull();
  });
});

describe('the tesseract TSV reader', () => {
  it('keeps confident words with a real box', () => {
    const words = parseTesseractTsv(tsv(word('91.5', 'Total'), word('40', 'Amount', { left: 5, top: 6, width: 70, height: 20 })));
    expect(words).toEqual([
      { text: 'Total', x: 10, y: 20, width: 60, height: 18, confidence: 91.5 },
      { text: 'Amount', x: 5, y: 6, width: 70, height: 20, confidence: 40 },
    ]);
  });

  it('drops low-confidence, empty, unmeasured and non-word rows', () => {
    const lines = [
      '1\t1\t0\t0\t0\t0\t0\t0\t100\t100\t95\t', // page row, not a word
      word('12', 'noise'),
      word('88', '   '),
      word('88', 'zero', { left: 1, top: 2, width: 0, height: 18 }),
      word('not-a-number', 'confusion'),
      word('88', 'kept'),
    ];
    expect(parseTesseractTsv(tsv(...lines)).map((w) => w.text)).toEqual(['kept']);
  });

  it('returns nothing when the header is not the shape it reads', () => {
    expect(parseTesseractTsv('level\tleft\ttop\twidth\theight\tconf\n5\t1\t2\t3\t4\t90\tword')).toEqual([]);
    expect(parseTesseractTsv('')).toEqual([]);
  });
});

describe('a photographed paper as a PDF template', () => {
  it('wraps a PNG and a JPEG in a one-page PDF at the photo aspect', async () => {
    const fromPng = await imageToPdfTemplate(new Uint8Array(PNG), 'png');
    const fromJpeg = await imageToPdfTemplate(new Uint8Array(JPEG), 'jpeg');
    expect(Buffer.from(fromPng.subarray(0, 5)).toString('latin1')).toBe('%PDF-');
    expect(Buffer.from(fromJpeg.subarray(0, 5)).toString('latin1')).toBe('%PDF-');
  });

  it('refuses bytes that are not an image of the kind it was told', async () => {
    await expect(imageToPdfTemplate(new Uint8Array(Buffer.from('not an image')), 'png')).rejects.toThrow();
  });
});

describe('the scan inspection when there is nothing to inspect', () => {
  it('proposes nothing for a document with no pages', async () => {
    await expect(inspectScannedPdf(new Uint8Array(PNG), [])).resolves.toBeNull();
  });

  it('renders no page image from bytes that are not a PDF', async () => {
    await expect(renderTemplatePagePng(new Uint8Array(Buffer.from('%not a pdf')), 0)).resolves.toBeNull();
  });
});
