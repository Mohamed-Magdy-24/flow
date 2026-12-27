import { useTranslation } from 'react-i18next';
import { Button } from '../../../design-system/components';
import { DEFAULT_SIGNATURE_MAX_BYTES, type SignatureValue } from '../signatureImage';
import { CANVAS_WIDTH } from './SignatureCanvasWidth';
import { CANVAS_HEIGHT } from './SignatureCanvasHeight';
import { useSignaturePad, type SignatureMode } from './useSignaturePad';

function SignatureModeTabs({ mode, processing, onSwitch }: {
  mode: SignatureMode; processing: boolean; onSwitch: (mode: SignatureMode) => void;
}) {
  const { t } = useTranslation();
  return <div className="signature__head">
    <span className="field__label">{t('actions.signature')}</span>
    <div className="signature__modes">
      <Button variant={mode === 'draw' ? 'primary' : 'ghost'} size="sm" disabled={processing} onClick={() => onSwitch('draw')}>
        {t('actions.signatureDraw')}
      </Button>
      <Button variant={mode === 'upload' ? 'primary' : 'ghost'} size="sm" disabled={processing} onClick={() => onSwitch('upload')}>
        {t('actions.signatureUpload')}
      </Button>
    </div>
  </div>;
}

function SignatureUpload({ value, processing, onUpload }: {
  value: SignatureValue | null; processing: boolean; onUpload: (file: File | undefined) => void;
}) {
  const { t } = useTranslation();
  return <div className="signature__upload">
    <input
      type="file"
      accept="image/png,image/jpeg"
      disabled={processing}
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Reset so choosing the same photo again after an error still fires.
        e.target.value = '';
        onUpload(file);
      }}
      aria-label={t('actions.signatureUpload')}
    />
    {processing && <span className="field__hint" aria-live="polite">{t('actions.signatureProcessing')}</span>}
    {/* The preview is the extracted signature on transparency, never the photo. */}
    {!processing && value && <img className="signature__preview" src={value.data} alt={t('actions.signature')} />}
  </div>;
}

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
  const pad = useSignaturePad(onChange, maxBytes);
  const { error, mode, processing } = pad.ui;
  return (
    <div className="signature">
      <SignatureModeTabs mode={mode} processing={processing} onSwitch={pad.switchMode} />
      {mode === 'draw' ? (
        <canvas
          ref={pad.canvasRef}
          className="signature__canvas"
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onPointerDown={pad.start}
          onPointerMove={pad.move}
          onPointerUp={pad.end}
          onPointerCancel={pad.end}
          onPointerLeave={pad.end}
          aria-label={t('actions.signature')}
        />
      ) : (
        <SignatureUpload value={value} processing={processing} onUpload={(file) => void pad.upload(file)} />
      )}
      <div className="signature__foot">
        <span className="field__hint" role={error ? 'alert' : undefined}>{error ?? t('actions.signatureHint')}</span>
        <Button variant="ghost" size="sm" onClick={pad.clear} disabled={!value || processing}>
          {t('actions.signatureClear')}
        </Button>
      </div>
    </div>
  );
}
