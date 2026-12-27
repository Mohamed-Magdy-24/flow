import { ArchiveImportRowStatus, type ImportReport } from './ImportReport';

export interface ArchiveImportRowView { file: string; isDuplicate: boolean; error?: string }

/** Import-report rows the dialog lists: everything that was not created, status already interpreted. */
export function archiveImportRowViews(report: ImportReport): ArchiveImportRowView[] {
  return report.rows
    .filter((row) => row.status !== ArchiveImportRowStatus.Created)
    .map((row) => ({ file: row.file, isDuplicate: row.status === ArchiveImportRowStatus.Duplicate, error: row.error }));
}

export function isZipImport(files: File[]): boolean {
  return files.length === 1 && /\.zip$/i.test(files[0]!.name);
}
