import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { arResources, enResources } from './resources';

export type Language = 'en' | 'ar';
export const LANGUAGES: readonly Language[] = ['en', 'ar'];
export const DEFAULT_LANGUAGE: Language = 'en';
const STORAGE_KEY = 'flow.language';

export const directionOf = (lng: Language): 'ltr' | 'rtl' => (lng === 'ar' ? 'rtl' : 'ltr');

export function storedLanguage(): Language {
  const v = localStorage.getItem(STORAGE_KEY);
  return v === 'ar' || v === 'en' ? v : DEFAULT_LANGUAGE;
}

export function applyLanguage(lng: Language): void {
  localStorage.setItem(STORAGE_KEY, lng);
  document.documentElement.lang = lng;
  document.documentElement.dir = directionOf(lng);
  void i18n.changeLanguage(lng);
}

/** The phrase a screen shows when a key is missing, so a person never reads a dictionary path. */
const NEUTRAL_PHRASE = '—';

/**
 * A key that is missing from the dictionary must never be printed. A screen that renders
 * `eta.outcome.accepted` is worse than one that renders a dash: it looks like data to the person
 * reading it, and in an Arabic screen it is Latin text in the middle of an Arabic table. The lookup
 * falls back to a neutral phrase and the missing key is named in the console so it gets fixed.
 */
const missingKeyHandler = (lngs: readonly string[], namespace: string, key: string): string => {
  const missing = `${namespace}:${key}`;
  if (import.meta.env.DEV) console.warn(`[i18n] missing key ${missing} for ${lngs.join(',')}`);
  const neutral = i18n.getResource(lngs[0] ?? DEFAULT_LANGUAGE, namespace, 'common.notTranslated');
  return typeof neutral === 'string' && neutral.length > 0 ? neutral : NEUTRAL_PHRASE;
};

void i18n.use(initReactI18next).init({
  // resources.ts merges the welcome/guide strings in and applies the Location
  // terminology over every string; the JSON keeps its historical wording.
  resources: { en: { translation: enResources }, ar: { translation: arResources } },
  lng: storedLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false },
  // A caller that passes a defaultValue has already said what to show - a humanised field name, for
  // instance - and that is better than a dash. Only a key with nothing behind it falls back to the
  // neutral phrase.
  parseMissingKeyHandler: (key, defaultValue) =>
    typeof defaultValue === 'string' && defaultValue.length > 0
      ? defaultValue
      : missingKeyHandler(i18n.languages as string[], 'translation', key),
});

export default i18n;
