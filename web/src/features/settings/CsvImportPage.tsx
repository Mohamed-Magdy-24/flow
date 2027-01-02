import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState, Table, Tabs, Textarea, useToast, type Column } from '../../design-system/components';
import { PageHeader } from '../../layout/PageHeader';
import { queries } from '../../shared/api/queries';
import { useAuth } from '../../shared/auth/AuthContext';
import { useApiError } from '../../shared/hooks/useApiError';
import { useViewModelState } from '../../shared/hooks/useViewModelState';
import {
  csvImportRowTone,
  type CsvImportKind,
  type CsvImportReport,
  type CsvImportRow,
} from './CsvImportReport';
import { readSpreadsheetPick } from './SpreadsheetImportFile';
import './CsvImportPage.css';

interface CsvImportView {
  kind: CsvImportKind;
  fileName: string;
  csv: string;
  xlsxBase64: string;
  pdfBase64: string;
  report: CsvImportReport | null;
}

/**
 * Spreadsheet import (#60): choose a CSV, Excel (.xlsx) or PDF file,
 * or paste CSV, check it (dry-run preview with a result per line), then import
 * the ready rows. The server re-validates on commit and stays the
 * truth; a retried commit carries one idempotency key so paper rows
 * replay instead of drafting twice.
 */
export function CsvImportPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const toast = useToast();
  const apiError = useApiError();
  const queryClient = useQueryClient();
  const canUsers = can('manageUserRoles');
  const canPapers = can('documents.create');
  const { state, patch } = useViewModelState<CsvImportView>({
    kind: canUsers ? 'users' : 'papers', fileName: '', csv: '', xlsxBase64: '', pdfBase64: '', report: null,
  });
  const commitKey = useRef<string | null>(null);

  const run = useMutation({
    mutationFn: (dryRun: boolean) => {
      if (!dryRun && !commitKey.current) commitKey.current = crypto.randomUUID();
      return queries.csvImport(
        state.pdfBase64
          ? { kind: state.kind, pdfBase64: state.pdfBase64, dryRun }
          : state.xlsxBase64
            ? { kind: state.kind, xlsxBase64: state.xlsxBase64, dryRun }
            : { kind: state.kind, csv: state.csv, dryRun },
        dryRun ? null : commitKey.current!,
      );
    },
    onSuccess: async (report) => {
      patch({ report });
      if (!report.dryRun) {
        commitKey.current = null;
        toast('success', t('csvImport.imported', { created: report.created, failed: report.failed }));
        await queryClient.invalidateQueries();
      }
    },
    onError: (e) => toast('error', apiError(e)),
  });

  if (!canUsers && !canPapers) return <EmptyState title={t('csvImport.noAccess')} />;

  const choose = async (chosen: File | undefined) => {
    if (!chosen) return;
    const pick = await readSpreadsheetPick(chosen);
    if (pick.format === 'unsupported' || pick.format === 'tooLarge') {
      toast('error', t(pick.format === 'unsupported' ? 'csvImport.unsupportedFile' : 'csvImport.fileTooLarge'));
      return;
    }
    if (pick.format === 'pdf') {
      patch({ fileName: pick.name, csv: '', xlsxBase64: '', pdfBase64: pick.pdfBase64, report: null });
    } else if (pick.format === 'xlsx') {
      patch({ fileName: pick.name, csv: '', xlsxBase64: pick.xlsxBase64, pdfBase64: '', report: null });
    } else {
      patch({ fileName: pick.name, csv: pick.csv, xlsxBase64: '', pdfBase64: '', report: null });
    }
    commitKey.current = null;
  };
  const report = state.report;
  return (
    <>
      <PageHeader title={t('csvImport.title')} subtitle={t('csvImport.subtitle')}
        actions={canUsers ? <Button variant="secondary" onClick={() => void queries.usersImportTemplate()}>
          {t('csvImport.downloadTemplate')}
        </Button> : undefined} />
      <Card>
        <CsvImportKindTabs
          kind={state.kind} canUsers={canUsers} canPapers={canPapers}
          onChange={(kind) => { patch({ kind, report: null }); commitKey.current = null; }}
        />
        <SpreadsheetSourceFields
          kind={state.kind} fileName={state.fileName} csv={state.csv}
          canCheck={Boolean(state.csv.trim() || state.xlsxBase64 || state.pdfBase64)}
          pending={run.isPending} canCommit={Boolean(report?.dryRun && report.ready > 0)}
          onChoose={(file) => void choose(file)}
          onPaste={(csv) => { patch({ csv, xlsxBase64: '', pdfBase64: '', fileName: '', report: null }); commitKey.current = null; }}
          onCheck={() => run.mutate(true)} onCommit={() => run.mutate(false)}
        />
      </Card>
      {report ? <CsvImportReportCard report={report} /> : null}
    </>
  );
}

/** Choose whether the spreadsheet rows import as users or as papers. */
function CsvImportKindTabs(props: {
  kind: CsvImportKind; canUsers: boolean; canPapers: boolean;
  onChange: (kind: CsvImportKind) => void;
}) {
  const { t } = useTranslation();
  const items = [
    ...(props.canUsers ? [{ id: 'users', label: t('csvImport.users') }] : []),
    ...(props.canPapers ? [{ id: 'papers', label: t('csvImport.papers') }] : []),
  ];
  return (
    <Tabs
      active={props.kind}
      onChange={(id) => props.onChange(id as CsvImportKind)}
      items={items}
    />
  );
}

/** Pick a CSV/Excel/PDF file or paste CSV, then check or commit the rows. */
function SpreadsheetSourceFields(props: {
  kind: CsvImportKind; fileName: string; csv: string;
  canCheck: boolean; pending: boolean; canCommit: boolean;
  onChoose: (file: File | undefined) => void; onPaste: (csv: string) => void;
  onCheck: () => void; onCommit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <p className="csvImport__text">{t(props.kind === 'users' ? 'csvImport.usersBody' : 'csvImport.papersBody')}</p>
      <p className="csvImport__text">{t('csvImport.pdfHint')}</p>
      <input
        type="file" accept=".csv,.xlsx,.pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf"
        aria-label={t('csvImport.chooseFile')} className="csvImport__file"
        onChange={(e) => { props.onChoose(e.target.files?.[0]); e.target.value = ''; }}
      />
      {props.fileName ? <p className="csvImport__text">{t('csvImport.chosen', { name: props.fileName })}</p> : null}
      <Textarea
        label={t('csvImport.orPaste')} optional rows={8} value={props.csv} dir="ltr"
        onChange={(e) => props.onPaste(e.target.value)}
      />
      <div className="csvImport__actions">
        <Button variant="secondary" disabled={!props.canCheck || props.pending} onClick={props.onCheck}>
          {props.pending ? t('csvImport.checking') : t('csvImport.preview')}
        </Button>
        {props.canCommit ? (
          <Button disabled={props.pending} onClick={props.onCommit}>
            {props.pending ? t('csvImport.committing') : t('csvImport.commit')}
          </Button>
        ) : null}
      </div>
    </>
  );
}

/** The per-line outcome table, for a preview and a finished import alike. */
function CsvImportReportCard({ report }: { report: CsvImportReport }) {
  const { t } = useTranslation();
  const columns: Column<CsvImportRow>[] = [
    { key: 'line', header: t('csvImport.line'), render: (row) => row.line },
    { key: 'label', header: t('csvImport.row'), render: (row) => row.label || '—' },
    {
      key: 'status', header: t('csvImport.status'),
      render: (row) => (
        <Badge tone={csvImportRowTone(row.status)}>
          {t(`csvImport.${row.status}`)}
        </Badge>
      ),
    },
    {
      key: 'detail', header: t('csvImport.detail'),
      render: (row) => [...row.errors.map((e) => `${e.field}: ${e.message}`), ...row.warnings].join(' · ') || '—',
    },
  ];
  return (
    <Card className="csvImport__report" title={t(report.dryRun ? 'csvImport.previewTitle' : 'csvImport.doneTitle')}>
      <p className="csvImport__text">
        {t('csvImport.summary', { total: report.total, ready: report.ready, created: report.created, failed: report.failed })}
      </p>
      <Table columns={columns} rows={report.rows} rowKey={(row) => String(row.line)} />
    </Card>
  );
}
