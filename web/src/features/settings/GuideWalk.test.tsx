import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../i18n';
import { GuideWalk } from './GuideWalk';
import type { GuideCardEntry } from './GuideGroups';

/**
 * His section 6: the Guide "must open the Guide page itself, explaining step by step logically and
 * with voice". These tests hold the walk on this page, in his order, and hold the voice to the
 * language the person is reading.
 */
const steps: GuideCardEntry[] = [
  { id: 'documentTypes', title: 'أنواع المستندات', body: 'عرّف الورقة أولًا.', action: 'افتح', route: '/settings/document-types' },
  { id: 'cycles', title: 'الدورة', body: 'ارسم من يعتمد.', action: 'افتح', route: '/settings/cycles' },
];

interface Utterance { text: string; lang: string; onend?: () => void }
const spoken: Utterance[] = [];
const speak = vi.fn((u: Utterance) => { spoken.push(u); });
const cancel = vi.fn();

beforeEach(async () => {
  await i18n.changeLanguage('ar');
  spoken.length = 0; speak.mockClear(); cancel.mockClear();
  Object.defineProperty(window, 'speechSynthesis', { value: { speak, cancel }, configurable: true, writable: true });
  (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class {
    text: string; lang = ''; onend?: () => void; onerror?: () => void;
    constructor(text: string) { this.text = text; }
  };
});

const renderWalk = (onClose = () => {}) => render(
  <MemoryRouter><GuideWalk entries={steps} onClose={onClose} /></MemoryRouter>,
);

describe('the step-by-step walk lives inside the Guide', () => {
  it('starts on the first step and reads it aloud in the interface language', () => {
    renderWalk();
    expect(screen.getByText('أنواع المستندات')).toBeTruthy();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(spoken[0]?.text).toContain('عرّف الورقة أولًا');
    expect(spoken[0]?.lang).toBe('ar-EG');
  });

  it('walks forward and back without leaving the page, and opens the exact screen from a step', () => {
    renderWalk();
    fireEvent.click(screen.getByRole('button', { name: /التالي/ }));
    expect(screen.getByText('الدورة')).toBeTruthy();
    expect(screen.getByRole('link', { name: /افتح/ }).getAttribute('href')).toBe('/settings/cycles');
    fireEvent.click(screen.getByRole('button', { name: /السابق/ }));
    expect(screen.getByText('أنواع المستندات')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /onboarding/ })).toBeNull();
  });

  it('turns the voice off, and then reads only when asked', () => {
    renderWalk();
    fireEvent.click(screen.getByRole('button', { name: /أوقف الصوت/ }));
    expect(cancel).toHaveBeenCalled();
    speak.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /التالي/ }));
    expect(speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /اسمع الشرح/ }));
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('closes from the last step', () => {
    const onClose = vi.fn();
    renderWalk(onClose);
    fireEvent.click(screen.getByRole('button', { name: /التالي/ }));
    fireEvent.click(screen.getByRole('button', { name: /تم، أغلق الشرح/ }));
    expect(onClose).toHaveBeenCalled();
  });

  it('offers no voice control where the browser has none, rather than a dead button', () => {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true, writable: true });
    delete (window as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
    renderWalk();
    expect(screen.queryByRole('button', { name: /الصوت/ })).toBeNull();
    expect(screen.getByText('أنواع المستندات')).toBeTruthy();
  });
});
