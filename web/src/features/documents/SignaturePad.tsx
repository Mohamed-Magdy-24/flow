import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../design-system/components';
import {
  DEFAULT_SIGNATURE_MAX_BYTES,
  SignatureExtractionError,
  dataUrlByteLength,
  extractSignatureFromFile,
  type SignatureValue,
} from './signatureImage';
import './SignaturePad.css';

export type { SignatureValue } from './signatureImage';
export { DEFAULT_SIGNATURE_MAX_BYTES } from './signatureImage';

const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 200;
/** A tap is not a signature: a stroke must travel at least this far (canvas units) to count. */
const MIN_STROKE_DISTANCE = 8;

/**
 * Draw with a finger or the mouse, or upload a photograph of a signature written on paper.
 * An uploaded photo is never kept as-is: the signature is extracted from it (paper removed,
 * cropped to the ink) and only that extracted PNG is previewed and handed to the caller.
 */
export function SignaturePad({
  value,
  onChange,
  maxBytes = DEFAULT_SIGNATURE_MAX_BYTES,
}: {
  value: SignatureValue | null;
  onChange: (next: SignatureValue | null) => void;
  maxBytes?: number;
}) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const strokeDistance = useRef(0);
  /** Whether the canvas already holds a real stroke from an earlier pointer press. */
  const hasInk = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'draw' | 'upload'>('draw');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (mode !== 'draw') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(canvas).getPropertyValue('--color-text').trim() || 'currentColor';
  }, [mode]);

  const pointOf = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  };

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    drawing.current = true;
    strokeDistance.current = 0;
    const point = pointOf(event);
    lastPoint.current = point;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    setError(null);
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const point = pointOf(event);
    if (lastPoint.current) {
      strokeDistance.current += Math.hypot(point.x - lastPoint.current.x, point.y - lastPoint.current.y);
    }
    lastPoint.current = point;
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    lastPoint.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Blank-draw guard: a press without movement leaves at most a dot, which is not a
    // signature. It neither replaces an earlier real stroke nor becomes a value itself.
    if (strokeDistance.current < MIN_STROKE_DISTANCE) {
      if (!hasInk.current) {
        canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
        onChange(null);
      }
      setError(t('actions.signatureDrawBlank'));
      return;
    }
    const data = canvas.toDataURL('image/png');
    if (dataUrlByteLength(data) > maxBytes) {
      setError(t('actions.signatureTooLarge'));
      return;
    }
    hasInk.current = true;
    setError(null);
    onChange({ mime: 'image/png', data });
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasInk.current = false;
    strokeDistance.current = 0;
    setError(null);
    onChange(null);
  };

  const upload = async (file: File | undefined) => {
    if (!file || processing) return;
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      setError(t('actions.signatureType'));
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      // Only the extracted signature leaves this component; the photograph itself is
      // decoded in memory, never previewed, stored, or sent anywhere.
      const extracted = await extractSignatureFromFile(file, maxBytes);
      onChange({ mime: extracted.mime, data: extracted.data });
    } catch (e) {
      onChange(null);
      if (e instanceof SignatureExtractionError && e.code === 'blank') {
        setError(t('actions.signatureBlank'));
      } else if (e instanceof SignatureExtractionError && e.code === 'too-large') {
        setError(t('actions.signatureTooLarge'));
      } else {
        setError(t('actions.signatureUnreadable'));
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="signature">
      <div className="signature__head">
        <span className="field__label">{t('actions.signature')}</span>
        <div className="signature__modes">
          <Button variant={mode === 'draw' ? 'primary' : 'ghost'} size="sm" disabled={processing} onClick={() => { setMode('draw'); clear(); }}>
            {t('actions.signatureDraw')}
          </Button>
          <Button variant={mode === 'upload' ? 'primary' : 'ghost'} size="sm" disabled={processing} onClick={() => { setMode('upload'); clear(); }}>
            {t('actions.signatureUpload')}
          </Button>
        </div>
      </div>
      {mode === 'draw' ? (
        <canvas
          ref={canvasRef}
          className="signature__canvas"
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerLeave={end}
          aria-label={t('actions.signature')}
        />
      ) : (
        <div className="signature__upload">
          <input
            type="file"
            accept="image/png,image/jpeg"
            disabled={processing}
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Reset so choosing the same photo again after an error still fires.
              e.target.value = '';
              void upload(file);
            }}
            aria-label={t('actions.signatureUpload')}
          />
          {processing && <span className="field__hint" aria-live="polite">{t('actions.signatureProcessing')}</span>}
          {/* The preview is the extracted signature on transparency, never the photo. */}
          {!processing && value && <img className="signature__preview" src={value.data} alt={t('actions.signature')} />}
        </div>
      )}
      <div className="signature__foot">
        <span className="field__hint" role={error ? 'alert' : undefined}>{error ?? t('actions.signatureHint')}</span>
        <Button variant="ghost" size="sm" onClick={clear} disabled={!value || processing}>
          {t('actions.signatureClear')}
        </Button>
      </div>
    </div>
  );
}
