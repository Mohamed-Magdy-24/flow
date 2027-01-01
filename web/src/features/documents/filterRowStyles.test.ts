import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * His words: "Search filters are made as a list under each other - they should be side by side, at most
 * two rows." The rule for that row existed in a stylesheet nobody imported, so `.docfilters` was dead
 * CSS and every filter stretched to the full width: the row became a column.
 *
 * This holds the import in place. It is a small test because the failure it guards is invisible in
 * TypeScript and in the unit tests - the page renders, it just renders wrong.
 */
const ROOT = join(process.cwd(), 'src');
const USERS = [
  'features/documents/DocumentListPage/DocumentListPage.tsx',
  'features/archive/ArchiveLocalView.tsx',
  'features/portal/PortalParts.tsx',
  'features/navision/NavisionParts.tsx',
  'features/settings/AuditPageParts.tsx',
];

describe('the filter row keeps its stylesheet', () => {
  it('is imported by every screen that uses the class', () => {
    for (const file of USERS) {
      const source = readFileSync(join(ROOT, file), 'utf8');
      expect(source, `${file} uses .docfilters and must import its stylesheet`).toMatch(/DocumentListPage\.css/);
    }
  });

  it('lays the row out side by side, and keeps a date labelled', () => {
    const css = readFileSync(join(ROOT, 'features/documents/DocumentListPage.css'), 'utf8');
    expect(css).toMatch(/\.docfilters \{[^}]*display: flex/);
    expect(css).toMatch(/\.docfilters > \.field \{[^}]*flex:/);
    expect(css).toMatch(/\.docfilters \.field--date \.field__label \{[^}]*position: static/);
  });
});
