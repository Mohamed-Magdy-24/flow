/** CSV import (#60) wire shapes: what one import reports, line by line. */
export type CsvImportKind = 'users' | 'papers';

/** What one imported row ended as; rows name it through these members. */
export const CsvImportRowStatus = {
  Ready: 'ready',
  Created: 'created',
  Error: 'error',
} as const;
export type CsvImportRowStatus =
  (typeof CsvImportRowStatus)[keyof typeof CsvImportRowStatus];

export interface CsvImportRow {
  line: number;
  label: string;
  status: CsvImportRowStatus;
  id?: string;
  errors: { field: string; message: string }[];
  warnings: string[];
}

export interface CsvImportReport {
  kind: CsvImportKind;
  dryRun: boolean;
  total: number;
  ready: number;
  created: number;
  failed: number;
  rows: CsvImportRow[];
}

/** The badge tone a row's outcome carries in the report table. */
export function csvImportRowTone(
  status: CsvImportRowStatus,
): 'danger' | 'success' | 'neutral' {
  switch (status) {
    case CsvImportRowStatus.Error:
      return 'danger';
    case CsvImportRowStatus.Created:
      return 'success';
    case CsvImportRowStatus.Ready:
      return 'neutral';
  }
}
