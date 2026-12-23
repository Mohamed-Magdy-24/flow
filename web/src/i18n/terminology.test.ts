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

  it('is idempotent and does not mutate the source dictionary', () => {
    const source = { nav: { factories: 'Factories' } };
    const once = applyTerminology(source, 'en');
    expect(once).toEqual({ nav: { factories: 'Locations' } });
    expect(source.nav.factories).toBe('Factories');
    expect(applyTerminology(once, 'en')).toEqual(once);
  });
});
