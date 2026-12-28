import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/spreadsheet_import_file.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/csv_import_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/csv_import_dto.dart';

/// Records what the cubit sent, answers a one-row-ready report.
class _RecordingAdmin implements AdminRepository {
  String? kind;
  String? csv;
  String? xlsxBase64;
  String? pdfBase64;
  bool? dryRun;
  String? idempotencyKey;

  @override
  Future<CsvImportReportDto> csvImport({
    required String kind,
    String? csv,
    String? xlsxBase64,
    String? pdfBase64,
    required bool dryRun,
    String? idempotencyKey,
  }) async {
    this.kind = kind;
    this.csv = csv;
    this.xlsxBase64 = xlsxBase64;
    this.pdfBase64 = pdfBase64;
    this.dryRun = dryRun;
    this.idempotencyKey = idempotencyKey;
    return CsvImportReportDto(
      dryRun: dryRun,
      total: 1,
      ready: dryRun ? 1 : 0,
      created: dryRun ? 0 : 1,
      failed: 0,
      rows: const [],
    );
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test(
    'a picked Excel file previews and commits as xlsxBase64 (#60)',
    () async {
      final repo = _RecordingAdmin();
      final cubit = CsvImportCubit(repo, NoticeCubit(), canUsers: false);
      final encoded = base64Encode([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);

      cubit.pickedXlsx('old-papers.xlsx', encoded);
      expect(cubit.state.fileName, 'old-papers.xlsx');

      await cubit.run(dryRun: true);
      expect(repo.kind, 'papers');
      expect(repo.csv, isNull);
      expect(repo.xlsxBase64, encoded);
      expect(repo.dryRun, isTrue);
      expect(repo.idempotencyKey, isNull);
      expect(cubit.state.report?.ready, 1);
      // The pick survives the preview, so commit sends the same file.
      expect(cubit.state.xlsxBase64, encoded);

      await cubit.run(dryRun: false);
      expect(repo.xlsxBase64, encoded);
      expect(repo.idempotencyKey, isNotNull);
      expect(cubit.state.report?.created, 1);
      await cubit.close();
    },
  );

  test('typing a paste wins over a picked Excel file', () async {
    final repo = _RecordingAdmin();
    final cubit = CsvImportCubit(repo, NoticeCubit(), canUsers: true);
    cubit.pickedXlsx('old-papers.xlsx', base64Encode([1, 2, 3]));
    cubit.edited('email,full_name\nsara@example.com,Sara');
    expect(cubit.state.xlsxBase64, isNull);
    expect(cubit.state.fileName, isNull);

    await cubit.run(dryRun: true);
    expect(repo.csv, contains('sara@example.com'));
    expect(repo.xlsxBase64, isNull);
    await cubit.close();
  });

  test('a picked PDF previews and commits as pdfBase64 (#60)', () async {
    final repo = _RecordingAdmin();
    final cubit = CsvImportCubit(repo, NoticeCubit(), canUsers: false);
    final encoded = base64Encode('%PDF-1.7 table'.codeUnits);

    cubit.pickedPdf('old-papers.pdf', encoded);
    expect(cubit.state.fileName, 'old-papers.pdf');

    await cubit.run(dryRun: true);
    expect(repo.kind, 'papers');
    expect(repo.csv, isNull);
    expect(repo.xlsxBase64, isNull);
    expect(repo.pdfBase64, encoded);
    expect(repo.dryRun, isTrue);
    expect(repo.idempotencyKey, isNull);
    expect(cubit.state.report?.ready, 1);
    // The pick survives the preview, so commit sends the same file.
    expect(cubit.state.pdfBase64, encoded);

    await cubit.run(dryRun: false);
    expect(repo.pdfBase64, encoded);
    expect(repo.idempotencyKey, isNotNull);
    expect(cubit.state.report?.created, 1);
    await cubit.close();
  });

  test('typing a paste wins over a picked PDF', () async {
    final repo = _RecordingAdmin();
    final cubit = CsvImportCubit(repo, NoticeCubit(), canUsers: true);
    cubit.pickedPdf('old-papers.pdf', base64Encode([1, 2, 3]));
    cubit.edited('email,full_name\nsara@example.com,Sara');
    expect(cubit.state.pdfBase64, isNull);
    expect(cubit.state.fileName, isNull);

    await cubit.run(dryRun: true);
    expect(repo.csv, contains('sara@example.com'));
    expect(repo.pdfBase64, isNull);
    await cubit.close();
  });

  test('the picker accepts PDF beside CSV and Excel', () {
    expect(SpreadsheetImportFile.allowedExtensions, ['csv', 'xlsx', 'pdf']);
    expect(
      SpreadsheetImportFile.classify('Old-Papers.PDF'),
      SpreadsheetFileKind.pdf,
    );
    expect(
      SpreadsheetImportFile.classify('scan.png'),
      SpreadsheetFileKind.unsupported,
    );
  });
}
