import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/csv_import_dto.dart';

/// The per-line result of a CSV import preview or commit (#60).
class CsvImportReportCard extends StatelessWidget {
  const CsvImportReportCard({super.key, required this.t, required this.report});

  final Strings t;
  final CsvImportReportDto report;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t(report.dryRun ? 'csvImport.previewTitle' : 'csvImport.doneTitle'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('csvImport.summary')
              .replaceAll('{total}', '${report.total}')
              .replaceAll('{ready}', '${report.ready}')
              .replaceAll('{created}', '${report.created}')
              .replaceAll('{failed}', '${report.failed}'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        for (final row in report.rows) ...[
          const SizedBox(height: Tk.s3),
          Text(
            '${row.line} · ${row.label} · ${t('csvImport.${row.status}')}',
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
          if (row.detail.isNotEmpty)
            Text(
              row.detail,
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
        ],
      ],
    ),
  );
}
