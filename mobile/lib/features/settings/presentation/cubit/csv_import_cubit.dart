import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/utils/idempotency.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/csv_import_dto.dart';

/// Spreadsheet/PDF import (#60) on mobile: pick a CSV, Excel (.xlsx)
/// or text-layer PDF file or paste CSV, check (dry-run), then import
/// the ready rows. The
/// server re-validates on commit and stays the truth; a retried commit
/// carries one idempotency key, minted per checked file.
class CsvImportState {
  const CsvImportState({
    this.kind = 'papers',
    this.busy = false,
    this.report,
    this.fileName,
    this.xlsxBase64,
    this.pdfBase64,
    this.pasteText = '',
  });

  final String kind;
  final bool busy;
  final CsvImportReportDto? report;

  /// The picked file's name, shown so the person sees what will import.
  final String? fileName;

  /// A picked Excel file, base64 for the server's own reader. Null when
  /// the source is CSV text (picked or pasted); typing a paste clears it.
  final String? xlsxBase64;

  /// A picked text-layer PDF, base64 for the server's own reader. Null
  /// unless the pick was a PDF; a scanned PDF is refused by name there.
  final String? pdfBase64;

  /// The CSV in the paste box, typed or read from a picked CSV file.
  /// The cubit holds it so the screen itself stays stateless.
  final String pasteText;

  CsvImportState copyWith({
    String? kind,
    bool? busy,
    CsvImportReportDto? report,
    bool clearReport = false,
    String? fileName,
    String? xlsxBase64,
    String? pdfBase64,
    bool clearPick = false,
    String? pasteText,
  }) => CsvImportState(
    kind: kind ?? this.kind,
    busy: busy ?? this.busy,
    report: clearReport ? null : report ?? this.report,
    fileName: clearPick ? null : fileName ?? this.fileName,
    xlsxBase64: clearPick ? null : xlsxBase64 ?? this.xlsxBase64,
    pdfBase64: clearPick ? null : pdfBase64 ?? this.pdfBase64,
    pasteText: pasteText ?? this.pasteText,
  );
}

class CsvImportCubit extends Cubit<CsvImportState> {
  CsvImportCubit(this._repo, this._notice, {required bool canUsers})
    : super(CsvImportState(kind: canUsers ? 'users' : 'papers'));

  final AdminRepository _repo;
  final NoticeCubit _notice;
  String? _commitKey;

  void setKind(String kind) {
    _commitKey = null;
    emit(state.copyWith(kind: kind, clearReport: true));
  }

  /// The paste changed: it wins over any picked file.
  void edited(String text) {
    _commitKey = null;
    emit(state.copyWith(pasteText: text, clearReport: true, clearPick: true));
  }

  /// A picked CSV file: its text sits in the paste box, its name shows.
  void pickedCsv(String name, String text) {
    _commitKey = null;
    emit(
      CsvImportState(
        kind: state.kind,
        busy: state.busy,
        fileName: name,
        pasteText: text,
      ),
    );
  }

  /// A picked Excel file: held as base64, never decoded into the paste box.
  void pickedXlsx(String name, String xlsxBase64) {
    _commitKey = null;
    emit(
      CsvImportState(
        kind: state.kind,
        busy: state.busy,
        fileName: name,
        xlsxBase64: xlsxBase64,
      ),
    );
  }

  /// A picked PDF: held as base64, never decoded into the paste box.
  void pickedPdf(String name, String pdfBase64) {
    _commitKey = null;
    emit(
      CsvImportState(
        kind: state.kind,
        busy: state.busy,
        fileName: name,
        pdfBase64: pdfBase64,
      ),
    );
  }

  Future<void> run({required bool dryRun}) async {
    final csv = state.pasteText;
    final binary = state.xlsxBase64 != null || state.pdfBase64 != null;
    if (state.busy || (!binary && csv.trim().isEmpty)) return;
    emit(state.copyWith(busy: true));
    try {
      if (!dryRun) _commitKey ??= newIdempotencyKey();
      final report = await _repo.csvImport(
        kind: state.kind,
        csv: binary ? null : csv,
        xlsxBase64: state.xlsxBase64,
        pdfBase64: state.pdfBase64,
        dryRun: dryRun,
        idempotencyKey: dryRun ? null : _commitKey,
      );
      if (isClosed) return;
      emit(state.copyWith(busy: false, report: report));
      if (!dryRun) {
        _commitKey = null;
        _notice.show(
          'csvImport.imported',
          args: {'created': '${report.created}', 'failed': '${report.failed}'},
        );
      }
    } catch (e) {
      if (isClosed) return;
      emit(state.copyWith(busy: false));
      _notice.fail(e);
    }
  }
}
