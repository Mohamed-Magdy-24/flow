import { describe, expect, it } from 'vitest';
import { applyTerminology, renameLocations } from './terminology';

describe('Location terminology', () => {
  it('renames English in every case, possessives included', () => {
    expect(renameLocations('Factories', 'en')).toBe('Locations');
    expect(renameLocations('All factories', 'en')).toBe('All locations');
    expect(renameLocations("The factory's manager", 'en')).toBe("The location's manager");
    expect(renameLocations('Factory Manager', 'en')).toBe('Location Manager');
    expect(renameLocations('FACTORY', 'en')).toBe('LOCATION');
  });

  it('renames Arabic with its prefixes', () => {
    expect(renameLocations('المصانع', 'ar')).toBe('المواقع');
    expect(renameLocations('كل المصانع', 'ar')).toBe('كل المواقع');
    expect(renameLocations('المصنع', 'ar')).toBe('الموقع');
    expect(renameLocations('للمصنع', 'ar')).toBe('للموقع');
    expect(renameLocations('مدير مصنع', 'ar')).toBe('مدير موقع');
  });

  it('leaves interpolation placeholders alone, so a screen never prints {{location}}', () => {
    // The running app showed "Showing {{location}} · BNF": the rename rewrote the placeholder while the
    // component still passed `factory`, so the person read the braces instead of the location's name.
    expect(renameLocations('Showing {{factory}}', 'en')).toBe('Showing {{factory}}');
    expect(renameLocations('تعرض {{factory}}', 'ar')).toBe('تعرض {{factory}}');
    expect(renameLocations('the factory {{code}}', 'en')).toBe('the location {{code}}');
    expect(applyTerminology({ scope: { showingFactory: 'Showing {{factory}}' } }, 'en'))
      .toEqual({ scope: { showingFactory: 'Showing {{factory}}' } });
  });

  it('is idempotent and does not mutate the source dictionary', () => {
    const source = { nav: { factories: 'Factories' } };
    const once = applyTerminology(source, 'en');
    expect(once).toEqual({ nav: { factories: 'Locations' } });
    expect(source.nav.factories).toBe('Factories');
    expect(applyTerminology(once, 'en')).toEqual(once);
  });
});
