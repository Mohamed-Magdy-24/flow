import { describe, expect, it } from 'vitest';
import { ArchiveImportRowStatus } from '../../../shared/api/types';
import { archiveImportRowViews, isZipImport } from './archiveImportReport';

describe('archiveImportRowViews', () => {
  it('lists only non-created rows with duplicate flagged', () => {
    const rows = archiveImportRowViews({
      created: 1, duplicates: 1, failed: 1,
      rows: [
        { file: 'a.pdf', status: ArchiveImportRowStatus.Created },
        { file: 'b.pdf', status: ArchiveImportRowStatus.Duplicate },
        { file: 'c.pdf', status: ArchiveImportRowStatus.Failed, error: 'bad scan' },
      ],
    });
    expect(rows).toEqual([
      { file: 'b.pdf', isDuplicate: true, error: undefined },
      { file: 'c.pdf', isDuplicate: false, error: 'bad scan' },
    ]);
  });
  it('detects a single zip as an import', () => {
    expect(isZipImport([new File([], 'papers.ZIP')])).toBe(true);
    expect(isZipImport([new File([], 'a.pdf'), new File([], 'b.zip')])).toBe(false);
  });
});
