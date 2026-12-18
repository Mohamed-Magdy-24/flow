/**
 * Turning a photograph of a signature on paper into the signature itself.
 *
 * A person writes on plain paper, photographs it, and uploads the photo. The paper is not part
 * of their signature, so it is removed here: near-white pixels become transparent, ink pixels are
 * kept and darkened, the result is cropped to the ink with a small margin, scaled to at most
 * {@link MAX_SIGNATURE_WIDTH} pixels wide, and handed back as a PNG. A photo with no ink in it
 * (a blank sheet, a wall) is refused rather than saved as an empty signature.
 */

export interface SignatureValue {
  /** Always PNG: drawn, or extracted from a photograph that is never stored. */
  mime: 'image/png';
  /** Base64 image data, with or without the data: prefix. */
  data: string;
}

/** The largest signature this account will store: 512 KB, enforced at every call site. */
export const DEFAULT_SIGNATURE_MAX_BYTES = 512 * 1024;

/** Extracted signatures are never wider than this; a phone photo is far larger than a signature needs. */
export const MAX_SIGNATURE_WIDTH = 1200;

/**
 * How far a pixel must sit from white (on its darkest channel, so blue or red ink counts as
 * strongly as black) before it is ink rather than paper. Paper in shadow and JPEG noise stay
 * below this; pen and pencil strokes clear it.
 */
const INK_SCORE = 48;
/** Below this a pixel is paper and becomes fully transparent; between the two, alpha ramps up. */
const PAPER_SCORE = 24;
/** At or above this, ink is fully opaque. */
const SOLID_SCORE = 96;
/** Ink is darkened by this factor so a grey pencil line still reads as a signature on paper. */
const INK_DARKEN = 0.45;

export type SignatureExtractionErrorCode = 'blank' | 'too-large' | 'unreadable';

export class SignatureExtractionError extends Error {
  readonly code: SignatureExtractionErrorCode;

  constructor(code: SignatureExtractionErrorCode) {
    super(code);
    this.name = 'SignatureExtractionError';
    this.code = code;
  }
}

export interface PixelImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface ProcessedSignature extends PixelImage {
  /** Number of pixels judged to be ink in the source photo. */
  inkPixels: number;
  /** The ink's bounding box in the source photo, before padding. */
  bbox: { x: number; y: number; width: number; height: number };
}

/** Distance from white on the darkest channel, weighted by the pixel's own opacity. */
function inkScore(data: Uint8ClampedArray, offset: number): number {
  const alpha = (data[offset + 3] ?? 0) / 255;
  if (alpha === 0) return 0;
  const darkest = Math.min(data[offset] ?? 255, data[offset + 1] ?? 255, data[offset + 2] ?? 255);
  return (255 - darkest) * alpha;
}

/**
 * Remove the paper, keep the ink, and crop to it. Returns null when there is no signature in
 * the picture: too few ink pixels to be a stroke rather than dust or noise.
 */
export function processSignaturePixels(source: PixelImage): ProcessedSignature | null {
  const { data, width, height } = source;
  if (width <= 0 || height <= 0 || data.length < width * height * 4) return null;

  let inkPixels = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (inkScore(data, (y * width + x) * 4) < INK_SCORE) continue;
      inkPixels += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  // A real stroke covers a visible share of the frame; a blank sheet with a speck or two does not.
  const minInkPixels = Math.max(24, Math.ceil(width * height * 0.0002));
  if (inkPixels < minInkPixels || maxX < 0) return null;
  const bbox = { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  if (Math.max(bbox.width, bbox.height) < 8) return null;

  const padding = Math.min(64, Math.max(8, Math.round(Math.max(bbox.width, bbox.height) * 0.04)));
  const cropX = Math.max(0, bbox.x - padding);
  const cropY = Math.max(0, bbox.y - padding);
  const cropWidth = Math.min(width, bbox.x + bbox.width + padding) - cropX;
  const cropHeight = Math.min(height, bbox.y + bbox.height + padding) - cropY;

  const out = new Uint8ClampedArray(cropWidth * cropHeight * 4);
  for (let y = 0; y < cropHeight; y += 1) {
    for (let x = 0; x < cropWidth; x += 1) {
      const from = ((cropY + y) * width + (cropX + x)) * 4;
      const to = (y * cropWidth + x) * 4;
      const score = inkScore(data, from);
      if (score <= PAPER_SCORE) continue; // paper: transparent black, the array's default
      const ramp = Math.min(1, (score - PAPER_SCORE) / (SOLID_SCORE - PAPER_SCORE));
      out[to] = Math.round((data[from] ?? 255) * INK_DARKEN);
      out[to + 1] = Math.round((data[from + 1] ?? 255) * INK_DARKEN);
      out[to + 2] = Math.round((data[from + 2] ?? 255) * INK_DARKEN);
      out[to + 3] = Math.round(255 * ramp);
    }
  }
  return { data: out, width: cropWidth, height: cropHeight, inkPixels, bbox };
}

/** Dimensions after scaling down to `maxWidth`, aspect kept; never scales up. */
export function scaledDimensions(width: number, height: number, maxWidth: number): { width: number; height: number } {
  if (width <= maxWidth) return { width, height };
  const scale = maxWidth / width;
  return { width: maxWidth, height: Math.max(1, Math.round(height * scale)) };
}

/** The decoded byte size of a base64 data URL, without decoding it. */
export function dataUrlByteLength(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const base64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Fall through to the <img> decoder, which accepts some files createImageBitmap refuses.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new SignatureExtractionError('unreadable'));
      img.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new SignatureExtractionError('unreadable');
  return [canvas, ctx];
}

export interface ExtractedSignature extends SignatureValue {
  mime: 'image/png';
  width: number;
  height: number;
  bytes: number;
}

/**
 * Extract the signature from an uploaded photo: decode it, remove the paper background, crop to
 * the ink, downscale to at most {@link MAX_SIGNATURE_WIDTH}px wide (further, if needed, to fit
 * `maxBytes`), and return it as a PNG. Throws {@link SignatureExtractionError} with code
 * 'blank' when the photo holds no ink, 'too-large' when even a small rendering exceeds
 * `maxBytes`, and 'unreadable' when the file cannot be decoded as an image.
 */
export async function extractSignatureFromFile(
  file: File,
  maxBytes: number = DEFAULT_SIGNATURE_MAX_BYTES,
): Promise<ExtractedSignature> {
  const decoded = await decodeImage(file);
  try {
    if (decoded.width <= 0 || decoded.height <= 0) throw new SignatureExtractionError('unreadable');
    const [, sourceCtx] = makeCanvas(decoded.width, decoded.height);
    sourceCtx.drawImage(decoded.source, 0, 0);
    let pixels: ImageData;
    try {
      pixels = sourceCtx.getImageData(0, 0, decoded.width, decoded.height);
    } catch {
      throw new SignatureExtractionError('unreadable');
    }
    const processed = processSignaturePixels({ data: pixels.data, width: pixels.width, height: pixels.height });
    if (!processed) throw new SignatureExtractionError('blank');

    const [cropped, croppedCtx] = makeCanvas(processed.width, processed.height);
    croppedCtx.putImageData(
      new ImageData(new Uint8ClampedArray(processed.data), processed.width, processed.height),
      0,
      0,
    );

    // Downscale to the width cap first; if the PNG still exceeds the byte budget (a very
    // detailed stroke), keep shrinking rather than refusing a signature that could fit.
    let target = scaledDimensions(processed.width, processed.height, MAX_SIGNATURE_WIDTH);
    for (;;) {
      const [out, outCtx] = makeCanvas(target.width, target.height);
      outCtx.imageSmoothingEnabled = true;
      outCtx.imageSmoothingQuality = 'high';
      outCtx.drawImage(cropped, 0, 0, target.width, target.height);
      const data = out.toDataURL('image/png');
      const bytes = dataUrlByteLength(data);
      if (bytes <= maxBytes) return { mime: 'image/png', data, width: target.width, height: target.height, bytes };
      if (target.width <= 240) throw new SignatureExtractionError('too-large');
      target = scaledDimensions(target.width, target.height, Math.max(240, Math.floor(target.width * 0.8)));
    }
  } finally {
    decoded.release();
  }
}
