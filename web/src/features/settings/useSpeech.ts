import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Speech out of the browser itself, for the Guide's voice.
 *
 * No package, no server, no key: `speechSynthesis` ships with the browser. His answer on the voice:
 * the Arabic Guide is read by an Arabic voice and the English Guide by an English voice, following
 * the interface language and switching with it; never an Arabic voice reading English text. So a
 * voice is chosen by language, the utterance speaks in that voice's own language, and where the
 * device has no voice for the language the control says so and stays disabled instead of reading
 * anything in the wrong voice.
 */
type Voice = { lang: string; name: string };
type Synthesis = {
  getVoices?: () => Voice[];
  speak?: (u: unknown) => void;
  cancel?: () => void;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
};

const synthesis = (): Synthesis | undefined =>
  (typeof window === 'undefined' ? undefined : (window as unknown as { speechSynthesis?: Synthesis }).speechSynthesis);

const hasUtterance = () => typeof window !== 'undefined'
  && typeof (window as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance === 'function';

const languageTag = (uiLanguage: string) => (uiLanguage.toLowerCase().startsWith('ar') ? 'ar' : 'en');
const normalise = (lang: string) => lang.toLowerCase().replace('_', '-');

/** The device's own voice for this language: an exact regional match first, then any voice of it. */
export function pickVoice(voices: readonly Voice[], uiLanguage: string): Voice | null {
  const tag = languageTag(uiLanguage);
  const exact = voices.find((v) => normalise(v.lang) === tag || normalise(v.lang).startsWith(`${tag}-`));
  return exact ?? voices.find((v) => normalise(v.lang).split('-')[0] === tag) ?? null;
}

export function useSpeech(uiLanguage: string) {
  const engine = synthesis();
  const supported = engine !== undefined && hasUtterance();
  const [voices, setVoices] = useState<readonly Voice[]>(() => engine?.getVoices?.() ?? []);
  const [speaking, setSpeaking] = useState(false);

  // Voices arrive asynchronously in most browsers: read them now and again when they load.
  useEffect(() => {
    if (!engine) return;
    const load = () => setVoices(engine.getVoices?.() ?? []);
    load();
    engine.addEventListener?.('voiceschanged', load);
    return () => engine.removeEventListener?.('voiceschanged', load);
  }, [engine]);

  const voice = useMemo(() => pickVoice(voices, uiLanguage), [voices, uiLanguage]);
  const available = supported && voice !== null;
  /** Why the voice cannot be used, as an i18n key; null when it can. */
  const unavailableReason = available ? null : (supported ? 'guide.walk.noVoice' : 'guide.walk.unsupported');

  const stop = useCallback(() => {
    synthesis()?.cancel?.();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text: string) => {
    const api = synthesis();
    if (!available || !voice || !api?.speak || !text.trim()) return;
    api.cancel?.();
    const Utterance = (window as unknown as {
      SpeechSynthesisUtterance: new (value: string) => { lang: string; voice: Voice; onend: () => void; onerror: () => void };
    }).SpeechSynthesisUtterance;
    const utterance = new Utterance(text);
    // The voice decides the language: the utterance never speaks in a language the text is not.
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    api.speak(utterance);
  }, [available, voice]);

  // A voice that keeps reading after its step is gone, or in the language just left, would talk over the person.
  useEffect(() => stop, [stop, uiLanguage]);

  return { supported, available, unavailableReason, speaking, speak, stop };
}
