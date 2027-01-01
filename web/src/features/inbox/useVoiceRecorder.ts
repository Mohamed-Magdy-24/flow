import { useCallback, useRef, useState } from 'react';

/**
 * A voice recording made in the browser and handed over as a file (his section 14: "make voice
 * recordings"). No package and no service: the microphone, MediaRecorder, and the same upload the
 * photos use. Where the browser has no recorder, or the person refuses the microphone, nothing is
 * offered and nothing is pretended.
 */
export interface Recorder {
  supported: boolean;
  recording: boolean;
  start: () => Promise<void>;
  stop: () => void;
}

export function useVoiceRecorder(onRecorded: (file: File) => void): Recorder {
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const supported = typeof navigator !== 'undefined'
    && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';

  const start = useCallback(async () => {
    if (!supported || recording) return;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const made = new MediaRecorder(stream);
    chunks.current = [];
    made.ondataavailable = (event) => { if (event.data.size > 0) chunks.current.push(event.data); };
    made.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunks.current, { type: made.mimeType || 'audio/webm' });
      setRecording(false);
      if (blob.size > 0) {
        const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '-');
        onRecorded(new File([blob], `voice-${stamp}.webm`, { type: blob.type }));
      }
    };
    made.start();
    recorder.current = made;
    setRecording(true);
  }, [supported, recording, onRecorded]);

  const stop = useCallback(() => {
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
  }, []);

  return { supported, recording, start, stop };
}
