
export function inkScore(data: Uint8ClampedArray, offset: number): number {
  const alpha = (data[offset + 3] ?? 0) / 255;
  if (alpha === 0) return 0;
  const darkest = Math.min(data[offset] ?? 255, data[offset + 1] ?? 255, data[offset + 2] ?? 255);
  return (255 - darkest) * alpha;
}
