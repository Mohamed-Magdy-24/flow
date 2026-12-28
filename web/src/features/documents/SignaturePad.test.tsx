import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignaturePad, type SignatureValue } from './SignaturePad';
import { DEFAULT_SIGNATURE_MAX_BYTES, SignatureExtractionError } from './signatureImage';
const extractMock = vi.hoisted(() => vi.fn());
vi.mock('./signatureImage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./signatureImage')>();
  return { ...actual, extractSignatureFromFile: extractMock };
});

const EXTRACTED = 'data:image/png;base64,EXTRACTED-SIGNATURE-ONLY';

function Harness({ onChange }: { onChange: (next: SignatureValue | null) => void }) {
  const { state, setter } = useViewModelState({ value: null as SignatureValue | null });
  const { value } = state; const setValue = setter('value');
  return (
    <SignaturePad
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    clearRect: vi.fn(),
    lineWidth: 0,
    lineCap: '',
    lineJoin: '',
    strokeStyle: '',
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,DRAWN');
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, width: 600, height: 200, right: 600, bottom: 200, x: 0, y: 0,
    toJSON: () => ({}),
  } as DOMRect);
  HTMLCanvasElement.prototype.setPointerCapture = vi.fn();
});

describe('the signature pad', () => {
  it('refuses a tap with no stroke movement as a blank signature', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const canvas = screen.getByLabelText('Your signature');
    fireEvent.pointerDown(canvas, { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(canvas, { clientX: 100, clientY: 100, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ mime: 'image/png' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/a tap is not a signature/i);
  });

  it('accepts a drawn stroke that actually moves', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const canvas = screen.getByLabelText('Your signature');
    fireEvent.pointerDown(canvas, { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 180, clientY: 70, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 260, clientY: 120, pointerId: 1 });
    fireEvent.pointerUp(canvas, { clientX: 260, clientY: 120, pointerId: 1 });
    expect(onChange).toHaveBeenCalledWith({ mime: 'image/png', data: 'data:image/png;base64,DRAWN' });
  });

  it('previews and returns only the extracted signature from an uploaded photo, capped at 512 KB', async () => {
    extractMock.mockResolvedValue({ mime: 'image/png', data: EXTRACTED, width: 900, height: 240, bytes: 40_000 });
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upload a picture' }));
    const file = new File(['the whole photograph'], 'paper.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Upload a picture'), { target: { files: [file] } });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith({ mime: 'image/png', data: EXTRACTED }));
    expect(extractMock).toHaveBeenCalledWith(file, DEFAULT_SIGNATURE_MAX_BYTES);
    // The preview is the extraction, never the photograph.
    expect(screen.getByRole('img', { name: 'Your signature' })).toHaveAttribute('src', EXTRACTED);
  });

  it('rejects a blank photo with guidance and no value', async () => {
    extractMock.mockRejectedValue(new SignatureExtractionError('blank'));
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Upload a picture' }));
    const file = new File(['blank sheet'], 'blank.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Upload a picture'), { target: { files: [file] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/No signature was found in that photo/i);
    expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ mime: 'image/png' }));
    expect(screen.queryByRole('img', { name: 'Your signature' })).toBeNull();
  });
});
