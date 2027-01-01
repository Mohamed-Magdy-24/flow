import { useCallback, useEffect, useState } from 'react';

/**
 * Speech out of the browser itself, for the Guide's voice.
 *
 * No package, no server, no key: `speechSynthesis` ships with the browser. The language is the one
 * the interface is already in, so the Arabic Guide is read in Arabic. Where the browser or the
 * device has no voice for that language the button is simply not offered (his section 6 asks for
 * voice; a device without a voice is stated, never faked).
 */
const speechLang = (uiLanguage: string) => (uiLanguage.toLowerCase().startsWith('ar') ? 'ar-EG' : 'en-US');

export function useSpeech(uiLanguage: string) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
    && typeof window.SpeechSynthesisUtterance === 'function';
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback((text: string) => {
    if (!supported || !text.trim()) return;
    window.speechSynthesis?.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = speechLang(uiLanguage);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis?.speak(utterance);
  }, [supported, uiLanguage]);

  // A voice that keeps reading after its step is gone would be the screen talking over the person.
  useEffect(() => stop, [stop]);

  return { supported, speaking, speak, stop };
}
