import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SignatureExtractionError, dataUrlByteLength, extractSignatureFromFile, type SignatureValue } from '../signatureImage';
import { CANVAS_WIDTH } from './SignatureCanvasWidth';
import { CANVAS_HEIGHT } from './SignatureCanvasHeight';
import { MIN_STROKE_DISTANCE } from './SignatureMinStrokeDistance';

export type SignatureMode = 'draw' | 'upload';

interface SignatureUiState { error: string | null; mode: SignatureMode; processing: boolean }

/** Canvas drawing + photo-extraction logic; SignaturePad only renders this model. */
export function useSignaturePad(onChange: (next: SignatureValue | null) => void, maxBytes: number) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const strokeDistance = useRef(0);
  /** Whether the canvas already holds a real stroke from an earlier pointer press. */
  const hasInk = useRef(false);
  const [ui, setUi] = useState<SignatureUiState>({ error: null, mode: 'draw', processing: false });
  const patch = (part: Partial<SignatureUiState>) => setUi((prev) => ({ ...prev, ...part }));

  useEffect(() => {
    if (ui.mode !== 'draw') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(canvas).getPropertyValue('--color-text').trim() || 'currentColor';
  }, [ui.mode]);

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
    patch({ error: null });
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
      patch({ error: t('actions.signatureDrawBlank') });
      return;
    }
    const data = canvas.toDataURL('image/png');
    if (dataUrlByteLength(data) > maxBytes) {
      patch({ error: t('actions.signatureTooLarge') });
      return;
    }
    hasInk.current = true;
    patch({ error: null });
    onChange({ mime: 'image/png', data });
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasInk.current = false;
    strokeDistance.current = 0;
    patch({ error: null });
    onChange(null);
  };

  const upload = async (file: File | undefined) => {
    if (!file || ui.processing) return;
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      patch({ error: t('actions.signatureType') });
      return;
    }
    patch({ processing: true, error: null });
    try {
      // Only the extracted signature leaves this component; the photograph itself is
      // decoded in memory, never previewed, stored, or sent anywhere.
      const extracted = await extractSignatureFromFile(file, maxBytes);
      onChange({ mime: extracted.mime, data: extracted.data });
    } catch (e) {
      onChange(null);
      if (e instanceof SignatureExtractionError && e.code === 'blank') {
        patch({ error: t('actions.signatureBlank') });
      } else if (e instanceof SignatureExtractionError && e.code === 'too-large') {
        patch({ error: t('actions.signatureTooLarge') });
      } else {
        patch({ error: t('actions.signatureUnreadable') });
      }
    } finally {
      patch({ processing: false });
    }
  };

  const switchMode = (mode: SignatureMode) => { patch({ mode }); clear(); };
  return { ui, canvasRef, start, move, end, clear, upload, switchMode };
}
