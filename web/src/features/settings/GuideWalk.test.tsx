import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { GuideWalk } from './GuideWalk';
import { pickVoice } from './useSpeech';
import type { GuideCardEntry } from './GuideGroups';

/**
 * His section 6: the Guide "must open the Guide page itself, explaining step by step logically and
 * with voice". His answer on the voice: Arabic voice on Arabic text, English voice on English text,
 * following the interface language; never a mixed pairing; and where the device has no voice for the
 * language, a disabled button with the reason instead of the wrong voice.
 */
const steps: GuideCardEntry[] = [
  { id: 'documentTypes', title: 'Document types', body: 'Name the paper first.', action: 'Open', route: '/settings/document-types' },
  { id: 'cycles', title: 'The cycle', body: 'Draw who approves.', action: 'Open', route: '/settings/cycles' },
];
const arabicSteps: GuideCardEntry[] = [
  { id: 'documentTypes', title: 'أنواع المستندات', body: 'عرّف الورقة أولًا.', action: 'افتح', route: '/settings/document-types' },
  { id: 'cycles', title: 'الدورة', body: 'ارسم من يعتمد.', action: 'افتح', route: '/settings/cycles' },
];

const arVoice = { lang: 'ar-EG', name: 'Arabic Egypt' };
const enVoice = { lang: 'en-US', name: 'English United States' };
const frVoice = { lang: 'fr-FR', name: 'French' };

interface Utterance { text: string; lang: string; voice?: { lang: string }; onend?: () => void }
const spoken: Utterance[] = [];
const speak = vi.fn((u: Utterance) => { spoken.push(u); });
const cancel = vi.fn();
let voices: { lang: string; name: string }[] = [arVoice, enVoice];

beforeEach(async () => {
  spoken.length = 0; speak.mockClear(); cancel.mockClear();
  voices = [arVoice, enVoice];
  Object.defineProperty(window, 'speechSynthesis', {
    value: { speak, cancel, getVoices: () => voices, addEventListener: () => {}, removeEventListener: () => {} },
    configurable: true, writable: true,
  });
  (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
    text: string; lang = ''; voice?: { lang: string }; onend?: () => void; onerror?: () => void;
    constructor(text: string) { this.text = text; }
  };
  await i18n.changeLanguage('en');
});

const renderWalk = (entries: GuideCardEntry[] = steps, onClose = () => {}) => render(
  <MemoryRouter><GuideWalk entries={entries} onClose={onClose} /></MemoryRouter>,
);

describe('the step-by-step walk lives inside the Guide', () => {
  it('starts on the first step, walks forward and back, and opens the exact screen from a step', () => {
    renderWalk();
    expect(screen.getByText('Document types')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(screen.getByText('The cycle')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open/ }).getAttribute('href')).toBe('/settings/cycles');
    fireEvent.click(screen.getByRole('button', { name: /Previous/ }));
    expect(screen.getByText('Document types')).toBeTruthy();
  });

  it('turns the voice off, and then reads only when asked', () => {
    renderWalk();
    fireEvent.click(screen.getByRole('button', { name: /Turn the voice off/ }));
    expect(cancel).toHaveBeenCalled();
    speak.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    expect(speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Hear this step/ }));
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('closes from the last step', () => {
    const onClose = vi.fn();
    renderWalk(steps, onClose);
    fireEvent.click(screen.getByRole('button', { name: /Next/ }));
    fireEvent.click(screen.getByRole('button', { name: /Done, close the walk/ }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe('the voice follows the interface language, never mixed', () => {
  it('reads English text with an English voice', () => {
    renderWalk();
    expect(spoken[0]?.text).toContain('Name the paper first');
    expect(spoken[0]?.voice).toBe(enVoice);
    expect(spoken[0]?.lang).toBe('en-US');
  });

  it('reads Arabic text with an Arabic voice', async () => {
    await i18n.changeLanguage('ar');
    renderWalk(arabicSteps);
    expect(spoken[0]?.text).toContain('عرّف الورقة أولًا');
    expect(spoken[0]?.voice).toBe(arVoice);
    expect(spoken[0]?.lang).toBe('ar-EG');
  });

  it('switches voice when the account language changes, cancelling the old reading first', async () => {
    const english = renderWalk();
    expect(spoken[0]?.lang).toBe('en-US');
    english.unmount();
    cancel.mockClear(); speak.mockClear();
    await i18n.changeLanguage('ar');
    renderWalk(arabicSteps);
    expect(cancel).toHaveBeenCalled();
    expect(spoken.at(-1)?.lang).toBe('ar-EG');
    expect(spoken.at(-1)?.text).toContain('عرّف الورقة أولًا');
    // Every reading pairs a voice with text of its own language, never across them.
    for (const u of spoken) {
      const arabicText = /[\u0600-\u06FF]/.test(u.text);
      expect(u.voice?.lang.startsWith(arabicText ? 'ar' : 'en')).toBe(true);
    }
  });

  it('never falls back to a voice of another language', () => {
    expect(pickVoice([frVoice], 'ar')).toBeNull();
    expect(pickVoice([frVoice], 'en')).toBeNull();
    expect(pickVoice([frVoice, arVoice], 'en')).toBeNull();
    expect(pickVoice([arVoice], 'ar')?.lang).toBe('ar-EG');
    expect(pickVoice([{ lang: 'ar_SA', name: 'Arabic Saudi' }], 'ar')?.lang).toBe('ar_SA');
  });

  it('disables the control with a reason where the device has no voice for the language', async () => {
    voices = [frVoice];
    renderWalk();
    const toggle = screen.getByRole('button', { name: /Turn the voice/ }) as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(screen.getByText(/no English voice/)).toBeTruthy();
    expect(speak).not.toHaveBeenCalled();

    await i18n.changeLanguage('ar');
    renderWalk(arabicSteps);
    expect(screen.getAllByText(/لا يوجد صوت عربي/).length).toBeGreaterThan(0);
    expect(speak).not.toHaveBeenCalled();
  });

  it('says plainly when the browser cannot read aloud at all, rather than a dead button', () => {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true, writable: true });
    delete (window as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
    renderWalk();
    expect((screen.getByRole('button', { name: /Turn the voice/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/cannot read text aloud/)).toBeTruthy();
  });
});
