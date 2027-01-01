/**
 * Product terminology, applied to every UI string at load.
 *
 * The installation unit is a **Location** on screen, in both languages. The
 * API, the database and the code keep their historical names (`site`,
 * `manageSites`, `/settings/factories`) — only what a person reads changes.
 * Applying the rename here, once, over the whole dictionary is what makes it
 * total: a string added tomorrow is renamed too, instead of the rename
 * depending on every author remembering it in two languages.
 */

const EN: readonly (readonly [RegExp, string])[] = [
  [/Factories/g, 'Locations'],
  [/factories/g, 'locations'],
  [/Factory/g, 'Location'],
  [/factory/g, 'location'],
  [/FACTORIES/g, 'LOCATIONS'],
  [/FACTORY/g, 'LOCATION'],
];

/** Arabic: مصنع/المصنع → موقع/الموقع, مصانع/المصانع → مواقع/المواقع (prefixes like ل/ب ride along). */
const AR: readonly (readonly [RegExp, string])[] = [
  [/المصانع/g, 'المواقع'],
  [/مصانع/g, 'مواقع'],
  [/المصنع/g, 'الموقع'],
  [/مصنع/g, 'موقع'],
];

/** `{{name}}` is code, not prose: renaming inside it breaks the interpolation the caller fills. */
const PLACEHOLDER = /(\{\{[^{}]*\}\})/g;

export function renameLocations(value: string, language: 'en' | 'ar'): string {
  const words = (text: string): string => {
    let out = text;
    for (const [pattern, replacement] of language === 'ar' ? AR : EN) out = out.replace(pattern, replacement);
    return out;
  };
  return value.split(PLACEHOLDER).map((part, index) => (index % 2 === 1 ? part : words(part))).join('');
}

type Dict = { [key: string]: string | Dict };

/** Returns a renamed copy; the imported JSON is never mutated. */
export function applyTerminology<T extends Dict>(dict: T, language: 'en' | 'ar'): T {
  const walk = (node: string | Dict): string | Dict =>
    typeof node === 'string'
      ? renameLocations(node, language)
      : Object.fromEntries(Object.entries(node).map(([k, v]) => [k, walk(v)]));
  return walk(dict) as T;
}
