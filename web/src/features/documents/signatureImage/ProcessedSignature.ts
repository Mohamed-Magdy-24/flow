import { PixelImage } from './PixelImage';
export interface ProcessedSignature extends PixelImage {
  /** Number of pixels judged to be ink in the source photo. */
  inkPixels: number;
  /** The ink's bounding box in the source photo, before padding. */
  bbox: { x: number; y: number; width: number; height: number };
}
