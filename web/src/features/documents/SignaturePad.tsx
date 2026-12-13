import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../design-system/components';
import './SignaturePad.css';

export interface SignatureValue {
  mime: 'image/png' | 'image/jpeg';
  /** Base64 image data, with or without the data: prefix. */
  data: string;
}

const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 200;

/** Draw with a finger or the mouse, or upload a picture of a signature. */
export function SignaturePad({ value, onChange, maxBytes }: { value: SignatureValue | null; onChange: (next: SignatureValue | null) => void; maxBytes?: number }) {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'draw' | 'upload'>('draw');

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(canvasRef.current!).getPropertyValue('--color-text').trim() || 'currentColor';
  }, []);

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
    const { x, y } = pointOf(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setError(null);
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = pointOf(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChange({ mime: 'image/png', data: canvas.toDataURL('image/png') });
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setError(null);
    onChange(null);
  };

  const upload = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      setError(t('actions.signatureType'));
      return;
    }
    if (maxBytes && file.size > maxBytes) {
      setError(t('actions.signatureTooLarge'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setError(null);
      onChange({ mime: file.type as SignatureValue['mime'], data: String(reader.result) });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="signature">
      <div className="signature__head">
        <span className="field__label">{t('actions.signature')}</span>
        <div className="signature__modes">
          <Button variant={mode === 'draw' ? 'primary' : 'ghost'} size="sm" onClick={() => { setMode('draw'); clear(); }}>
            {t('actions.signatureDraw')}
          </Button>
          <Button variant={mode === 'upload' ? 'primary' : 'ghost'} size="sm" onClick={() => { setMode('upload'); clear(); }}>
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
          onPointerLeave={end}
          aria-label={t('actions.signature')}
        />
      ) : (
        <div className="signature__upload">
          <input type="file" accept="image/png,image/jpeg" onChange={(e) => upload(e.target.files?.[0])} aria-label={t('actions.signatureUpload')} />
          {value && <img className="signature__preview" src={value.data} alt={t('actions.signature')} />}
        </div>
      )}
      <div className="signature__foot">
        <span className="field__hint">{error ?? t('actions.signatureHint')}</span>
        <Button variant="ghost" size="sm" onClick={clear} disabled={!value}>
          {t('actions.signatureClear')}
        </Button>
      </div>
    </div>
  );
}
