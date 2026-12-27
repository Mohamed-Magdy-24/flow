import '.././DocTypeEditorPage.css';
import { ARABIC_LATIN } from './ArabicLatin';
import { LATIN } from './Latin';

export function keyFromLabel(label: string): string {
  const cleaned = label.normalize('NFKD').replace(/[^\p{Letter}\p{Number}\s]/gu, ' ').trim();
  // Every letter is transliterated, not just the first of each word: a label typed only in Arabic must
  // produce a key that is different from the next Arabic label, or the duplicate-key rule kills Save again
  // with a new cause and the same silence.
  const words = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (LATIN.test(w) ? w : [...w].map((ch) => ARABIC_LATIN[ch] ?? (/[0-9]/.test(ch) ? ch : '')).join('')))
    .filter((w) => w.length > 0);
  if (words.length === 0) return '';
  const camel = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0]!.toUpperCase() + w.slice(1).toLowerCase())).join('');
  // A key starts with a letter: "1st approver" loses its leading digit rather than producing 1stApprover.
  const ascii = camel.replace(/[^a-zA-Z0-9]/g, '').replace(/^[^a-zA-Z]+/, '');
  return ascii ? ascii[0]!.toLowerCase() + ascii.slice(1) : '';
}
