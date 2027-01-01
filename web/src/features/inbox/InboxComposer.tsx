import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, Mic, Paperclip, Send, Smile, Square } from 'lucide-react';
import { Button } from '../../design-system/components';
import { useVoiceRecorder } from './useVoiceRecorder';
import { InboxStickerPicker } from './InboxStickerPicker';

/**
 * Writing into a chat: words, a photo or document, or a paper. His section 14 asks for all three in a
 * normal chat, so all three sit in one row under the thread.
 */
export function InboxComposer({ state }: { state: {
  activeId: string; draft: string; setDraft: (value: string) => void; setPaperOpen: (open: boolean) => void;
  send: { mutate: (v: { id: string; body: string }) => void; isPending: boolean };
  attach: { mutate: (v: { id: string; file: File }) => void };
  sendSticker: { mutate: (v: { id: string; stickerId: string }) => void };
} }) {
  const { t } = useTranslation();
  const [stickersOpen, setStickersOpen] = useState(false);
  const voice = useVoiceRecorder((file) => state.attach.mutate({ id: state.activeId, file }));
  const submit = () => {
    const body = state.draft.trim();
    if (body && state.activeId) state.send.mutate({ id: state.activeId, body });
  };
  return (
    <footer className="inbox__composer">
      {stickersOpen && (
        <InboxStickerPicker onClose={() => setStickersOpen(false)}
          onPick={(stickerId) => {
            setStickersOpen(false);
            if (state.activeId) state.sendSticker.mutate({ id: state.activeId, stickerId });
          }} />
      )}
      <textarea value={state.draft} onChange={(event) => state.setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); }
        }}
        placeholder={t('inbox.composer')} rows={1} maxLength={4000} aria-label={t('inbox.composer')} />
      <label className="inbox__attach" aria-label={t('inbox.attachFile')} title={t('inbox.attachFile')}>
        <Paperclip size={15} aria-hidden="true" />
        <input type="file" hidden aria-label={t('inbox.attachFile')}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file && state.activeId) state.attach.mutate({ id: state.activeId, file });
            event.target.value = '';
          }} />
      </label>
      {voice.supported && (
        <Button variant={voice.recording ? 'danger' : 'secondary'} aria-pressed={voice.recording}
          aria-label={voice.recording ? t('inbox.stopRecording') : t('inbox.recordVoice')}
          onClick={() => { if (voice.recording) voice.stop(); else void voice.start(); }}>
          {voice.recording ? <Square size={15} /> : <Mic size={15} />}
        </Button>
      )}
      <Button variant="secondary" aria-pressed={stickersOpen} aria-label={t('inbox.sendSticker')}
        onClick={() => setStickersOpen((open) => !open)}>
        <Smile size={15} />
      </Button>
      <Button variant="secondary" onClick={() => state.setPaperOpen(true)} aria-label={t('inbox.sendPaper')}>
        <FileText size={15} />
      </Button>
      <Button variant="primary" onClick={submit} disabled={!state.draft.trim() || state.send.isPending}
        aria-label={t('inbox.send')}><Send size={15} /></Button>
    </footer>
  );
}
