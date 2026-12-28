import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_dto.dart';

/// One report row, display-ready: entity name and its four figures.
class ConfigReportRowDto {
  const ConfigReportRowDto({
    required this.entityLabel,
    required this.figuresLabel,
  });

  final String entityLabel;
  final String figuresLabel;
}

/// The import report card, display-ready in the reader's language.
class ConfigReportViewDto {
  const ConfigReportViewDto({
    required this.title,
    required this.body,
    required this.rows,
    required this.warnings,
    required this.accountsNeedingPassword,
  });

  factory ConfigReportViewDto.fromReport(
    ConfigTransferReportDto report,
    Strings strings,
  ) => ConfigReportViewDto(
    title: strings(
      report.dryRun
          ? 'configTransferPreviewTitle'
          : 'configTransferAppliedTitle',
    ),
    body: strings(
      report.dryRun ? 'configTransferPreviewBody' : 'configTransferAppliedBody',
    ),
    rows: [
      for (final row in report.counts)
        ConfigReportRowDto(
          entityLabel: strings('configTransfer.entities.${row.entity}'),
          figuresLabel: Strings.ltr(
            '${strings('configTransferCreated')} ${row.created} · '
            '${strings('configTransferUpdated')} ${row.updated} · '
            '${strings('configTransferUnchanged')} ${row.unchanged} · '
            '${strings('configTransferSkipped')} ${row.skipped}',
          ),
        ),
    ],
    warnings: report.warnings,
    accountsNeedingPassword: report.accountsNeedingPassword,
  );

  final String title;
  final String body;
  final List<ConfigReportRowDto> rows;
  final List<String> warnings;
  final List<String> accountsNeedingPassword;
}

/// One history row, display-ready.
class ConfigHistoryRowViewDto {
  const ConfigHistoryRowViewDto({
    required this.id,
    required this.title,
    required this.metaLabel,
    required this.checksumLabel,
  });

  factory ConfigHistoryRowViewDto.fromRow(
    ConfigTransferRowDto row,
    Strings strings,
  ) {
    final at = DateTime.tryParse(row.at);
    return ConfigHistoryRowViewDto(
      id: row.id,
      title:
          '${strings('configTransfer.kinds.${row.kind}')} · '
          '${strings('configTransfer.statuses.${row.status}')}',
      metaLabel: [
        if (at != null) formatDateTime(at.toLocal(), isAr: strings.isAr),
        row.actorName ?? '—',
      ].join(' · '),
      checksumLabel: row.checksum.length > 12
          ? row.checksum.substring(0, 12)
          : row.checksum,
    );
  }

  final String id;
  final String title;
  final String metaLabel;
  final String checksumLabel;
}
