import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SIGNATURE_MAX_BYTES,
  SignatureExtractionError,
  dataUrlByteLength,
  extractSignatureFromFile,
  processSignaturePixels,
  scaledDimensions,
  type PixelImage,
} from './signatureImage';

/** A white sheet with a solid ink block drawn on it. */
function sheet(width: number, height: number, ink?: { x: number; y: number; w: number; h: number; rgb?: [number, number, number] }): PixelImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data.set([255, 255, 255, 255], i * 4);
  }
  if (ink) {
    const [r, g, b] = ink.rgb ?? [20, 20, 20];
    for (let y = ink.y; y < ink.y + ink.h; y += 1) {
      for (let x = ink.x; x < ink.x + ink.w; x += 1) {
        data.set([r, g, b, 255], (y * width + x) * 4);
      }
    }
  }
  return { data, width, height };
}

const pixelAt = (image: PixelImage, x: number, y: number): [number, number, number, number] => {
  const offset = (y * image.width + x) * 4;
  return [image.data[offset] ?? 0, image.data[offset + 1] ?? 0, image.data[offset + 2] ?? 0, image.data[offset + 3] ?? 0];
};

describe('extracting a signature from a photograph of paper', () => {
  it('removes the white paper, keeps the ink dark and opaque, and crops to the ink with padding', () => {
    const processed = processSignaturePixels(sheet(100, 60, { x: 30, y: 20, w: 40, h: 10 }));
    expect(processed).not.toBeNull();
    expect(processed!.bbox).toEqual({ x: 30, y: 20, width: 40, height: 10 });
    // 8px of padding around the ink on every side.
    expect(processed!.width).toBe(56);
    expect(processed!.height).toBe(26);
    // Paper corners are fully transparent.
    expect(pixelAt(processed!, 0, 0)[3]).toBe(0);
    expect(pixelAt(processed!, 55, 25)[3]).toBe(0);
    // Ink stays dark and solid.
    const ink = pixelAt(processed!, 28, 13);
    expect(ink[3]).toBe(255);
    expect(Math.max(ink[0], ink[1], ink[2])).toBeLessThan(40);
  });

  it('keeps coloured ink, darkened, instead of treating it as paper', () => {
    const processed = processSignaturePixels(sheet(80, 50, { x: 20, y: 15, w: 40, h: 8, rgb: [30, 80, 220] }));
    expect(processed).not.toBeNull();
    const ink = pixelAt(processed!, 28, 12);
    expect(ink[3]).toBe(255);
    expect(ink[2]).toBeGreaterThan(ink[0]); // still blue
    expect(ink[2]).toBeLessThan(220); // but darkened
  });

  it('rejects a blank sheet and a sheet with only specks', () => {
    expect(processSignaturePixels(sheet(100, 60))).toBeNull();
    expect(processSignaturePixels(sheet(100, 60, { x: 50, y: 30, w: 2, h: 2 }))).toBeNull();
  });

  it('scales down to the width cap and never scales up', () => {
    expect(scaledDimensions(2400, 600, 1200)).toEqual({ width: 1200, height: 300 });
    expect(scaledDimensions(800, 200, 1200)).toEqual({ width: 800, height: 200 });
  });

  it('measures a data URL in decoded bytes', () => {
    expect(dataUrlByteLength('data:image/png;base64,AAAA')).toBe(3);
    expect(dataUrlByteLength('data:image/png;base64,AAA=')).toBe(2);
    expect(DEFAULT_SIGNATURE_MAX_BYTES).toBe(512 * 1024);
  });
});

describe('extractSignatureFromFile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** jsdom has no canvas rasteriser; fake just enough of it to drive the extraction. */
  function fakeCanvas(photo: PixelImage) {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({
      width: photo.width,
      height: photo.height,
      close: vi.fn(),
    })));
    vi.stubGlobal('ImageData', class {
      data: Uint8ClampedArray;
      width: number;
      height: number;
      constructor(data: Uint8ClampedArray, width: number, height: number) {
        this.data = data;
        this.width = width;
        this.height = height;
      }
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      return {
        drawImage: vi.fn(),
        putImageData: vi.fn(),
        getImageData: () => ({ data: photo.data, width: photo.width, height: photo.height }),
        imageSmoothingEnabled: false,
        imageSmoothingQuality: 'low',
      } as unknown as CanvasRenderingContext2D;
    });
    // A PNG whose size grows with the canvas width, so the byte budget can force a shrink.
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement) {
      return `data:image/png;base64,${'A'.repeat(this.width * 2)}`;
    });
  }

  it('decodes the photo, crops the ink, downscales to 1200px wide, and returns a PNG', async () => {
    fakeCanvas(sheet(2400, 800, { x: 600, y: 300, w: 1200, h: 100 }));
    const file = new File(['photo'], 'signature.jpg', { type: 'image/jpeg' });
    const extracted = await extractSignatureFromFile(file);
    expect(extracted.mime).toBe('image/png');
    expect(extracted.width).toBe(1200);
    expect(extracted.data.startsWith('data:image/png;base64,')).toBe(true);
    expect(extracted.bytes).toBeLessThanOrEqual(DEFAULT_SIGNATURE_MAX_BYTES);
  });

  it('shrinks further when the PNG would exceed the byte budget', async () => {
    fakeCanvas(sheet(2400, 800, { x: 600, y: 300, w: 1200, h: 100 }));
    const file = new File(['photo'], 'signature.jpg', { type: 'image/jpeg' });
    const extracted = await extractSignatureFromFile(file, 1000);
    expect(extracted.bytes).toBeLessThanOrEqual(1000);
    expect(extracted.width).toBeLessThan(1200);
  });

  it('refuses a photograph with no ink in it', async () => {
    fakeCanvas(sheet(800, 400));
    const file = new File(['photo'], 'blank.jpg', { type: 'image/jpeg' });
    await expect(extractSignatureFromFile(file)).rejects.toMatchObject({
      name: 'SignatureExtractionError',
      code: 'blank',
    } satisfies Partial<SignatureExtractionError>);
  });
});
