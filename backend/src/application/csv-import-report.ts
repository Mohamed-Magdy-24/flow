import {
  CsvImportRowStatus,
  type CsvImportKind,
  type CsvRowError,
} from '../domain/csv-import.js';

/** What one CSV import (preview or commit) reports back, line by line. */
export interface CsvImportRowReport {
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
  rows: CsvImportRowReport[];
}

export function csvImportReport(
  kind: CsvImportKind, dryRun: boolean, total: number, rows: CsvImportRowReport[],
): CsvImportReport {
  const sorted = [...rows].sort((a, b) => a.line - b.line);
  return {
    kind, dryRun, total, rows: sorted,
    ready: sorted.filter((r) => r.status === CsvImportRowStatus.Ready).length,
    created: sorted.filter((r) => r.status === CsvImportRowStatus.Created).length,
    failed: sorted.filter((r) => r.status === CsvImportRowStatus.Error).length,
  };
}

/** Validation errors grouped into one report row per file line. */
export function csvErrorRows(errors: CsvRowError[]): CsvImportRowReport[] {
  const byLine = new Map<number, CsvImportRowReport>();
  for (const e of errors) {
    const row = byLine.get(e.line) ?? { line: e.line, label: '', status: CsvImportRowStatus.Error, errors: [], warnings: [] };
    row.errors.push({ field: e.field, message: e.message });
    byLine.set(e.line, row);
  }
  return [...byLine.values()];
}
