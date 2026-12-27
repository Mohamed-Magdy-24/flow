import { SignatureExtractionError } from './SignatureExtractionError';
export function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new SignatureExtractionError('unreadable');
  return [canvas, ctx];
}
