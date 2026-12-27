import { DEFAULT_SIGNATURE_MAX_BYTES } from './SignatureMaxBytes';
import { MAX_SIGNATURE_WIDTH } from './SignatureMaxWidth';
import { SignatureExtractionError } from './SignatureExtractionError';
import { processSignaturePixels } from './processSignaturePixels';
import { scaledDimensions } from './scaledDimensions';
import { dataUrlByteLength } from './dataUrlByteLength';
import { decodeImage } from './decodeImage';
import { makeCanvas } from './makeCanvas';
import { ExtractedSignature } from './ExtractedSignature';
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
