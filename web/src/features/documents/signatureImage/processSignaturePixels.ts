import { INK_SCORE } from './InkScoreThreshold';
import { PAPER_SCORE } from './PaperScore';
import { SOLID_SCORE } from './SolidScore';
import { INK_DARKEN } from './InkDarken';
import { PixelImage } from './PixelImage';
import { ProcessedSignature } from './ProcessedSignature';
import { inkScore } from './inkScore';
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
