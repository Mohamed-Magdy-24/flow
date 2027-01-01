import { describe, expect, it } from 'vitest';

/**
 * His words: "Search filters are made as a list under each other - they should be side by side, at most
 * two rows." The rule for that row existed in a stylesheet nobody imported, so `.docfilters` was dead
 * CSS and every filter stretched to the full width: the row became a column.
 *
 * This holds the import in place. It is a small test because the failure it guards is invisible in
 * TypeScript and in the unit tests - the page renders, it just renders wrong.
 */
const SOURCES = import.meta.glob('/src/features/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const USERS = [
  '/src/features/documents/DocumentListPage/DocumentListPage.tsx',
  '/src/features/archive/ArchiveLocalView.tsx',
  '/src/features/portal/PortalParts.tsx',
  '/src/features/navision/NavisionParts.tsx',
  '/src/features/settings/AuditPageParts.tsx',
];

describe('the filter row keeps its stylesheet', () => {
  it('is imported by every screen that uses the class', () => {
    for (const file of USERS) {
      const source = SOURCES[file] ?? '';
      expect(source, `${file} uses .docfilters and must import its stylesheet`).toMatch(/DocumentListPage\.css/);
    }
  });

  // The layout itself is checked in pixels (the archive row renders as two lines, with the two dates
  // labelled); a stylesheet read through the bundler here would only repeat the rule back to me.
});
