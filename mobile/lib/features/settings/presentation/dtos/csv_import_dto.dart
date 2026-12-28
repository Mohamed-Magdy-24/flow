import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

/// One line of a CSV import report (#60), as the server judged it.
class CsvImportRowDto {
  const CsvImportRowDto({
    required this.line,
    required this.label,
    required this.status,
    required this.detail,
  });

  factory CsvImportRowDto.fromPayload(SettingsPayload row) => CsvImportRowDto(
    line: row.integer('line') ?? 0,
    label: row.stringOr('label'),
    status: row.stringOr('status'),
    detail: [
      for (final error in row.list('errors'))
        '${error.stringOr('field')}: ${error.stringOr('message')}',
      ...row.strings('warnings'),
    ].join(' · '),
  );

  final int line;
  final String label;

  /// ready | created | error, exactly as the server named it.
  final String status;
  final String detail;
}

/// A CSV import preview or commit, line by line.
class CsvImportReportDto {
  const CsvImportReportDto({
    required this.dryRun,
    required this.total,
    required this.ready,
    required this.created,
    required this.failed,
    required this.rows,
  });

  factory CsvImportReportDto.fromPayload(SettingsPayload payload) =>
      CsvImportReportDto(
        dryRun: payload.boolean('dryRun'),
        total: payload.integer('total') ?? 0,
        ready: payload.integer('ready') ?? 0,
        created: payload.integer('created') ?? 0,
        failed: payload.integer('failed') ?? 0,
        rows: payload.list('rows').map(CsvImportRowDto.fromPayload).toList(),
      );

  final bool dryRun;
  final int total;
  final int ready;
  final int created;
  final int failed;
  final List<CsvImportRowDto> rows;
}
