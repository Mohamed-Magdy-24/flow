import { useTranslation } from 'react-i18next';

/**
 * A glyph that points along the reading direction.
 *
 * An arrow is not decoration: it says "then this". A right-pointing arrow in an Arabic line points back at
 * the thing that came first, so a date window or a site-to-site mapping reads as if it ran the other way.
 * The glyph therefore follows the locale rather than being written once into the string, and it is isolated
 * so the bidi algorithm cannot reorder it against the numbers or names on either side.
 */
export function DirectionalArrow({ ltr = '→', rtl = '←', className }: { ltr?: string; rtl?: string; className?: string }) {
  const { i18n } = useTranslation();
  const arabic = i18n.language === 'ar';
  return (
    <span className={className} aria-hidden="true" style={{ unicodeBidi: 'isolate', display: 'inline-block' }} data-directional-arrow={arabic ? 'rtl' : 'ltr'}>
      {arabic ? rtl : ltr}
    </span>
  );
}

/**
 * Two values that read in sequence, laid out in the reading direction with the arrow between them.
 *
 * In English the first value sits on the left; in Arabic it sits on the right, because that is where a
 * reader starts. Each child is expected to isolate its own script - the date runs already do - so the pair
 * cannot be reordered by the bidi algorithm the way a bare "A → B" in an Arabic paragraph is.
 */
export function DirectionalPair({ from, to, className }: { from: React.ReactNode; to: React.ReactNode; className?: string }) {
  const { i18n } = useTranslation();
  const arabic = i18n.language === 'ar';
  return (
    <span className={className} dir={arabic ? 'rtl' : 'ltr'} style={{ display: 'inline-flex', gap: 'var(--space-1)', alignItems: 'center' }} data-directional-pair={arabic ? 'rtl' : 'ltr'}>
      {from}
      <DirectionalArrow />
      {to}
    </span>
  );
}
