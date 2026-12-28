import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/config_transfer_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/config_transfer_view_dto.dart';

/// One entity line of the import report.
class ConfigReportRow extends StatelessWidget {
  const ConfigReportRow({super.key, required this.row});

  final ConfigReportRowDto row;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: Tk.s1),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(row.entityLabel, style: flowText(Tk.tSm, w: FontWeight.w600)),
        Text(
          row.figuresLabel,
          textDirection: TextDirection.ltr,
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
      ],
    ),
  );
}

/// A titled list inside the report: warnings, or the accounts created
/// without a password.
class ConfigReportList extends StatelessWidget {
  const ConfigReportList({
    super.key,
    required this.title,
    this.body,
    required this.items,
  });

  final String title;
  final String? body;
  final List<String> items;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: flowText(Tk.tSm, w: FontWeight.w600)),
        if (body case final text?)
          Text(text, style: flowText(Tk.tSm, color: Palette.muted)),
        for (final item in items)
          Text(item, style: flowText(Tk.tSm, color: Palette.muted)),
      ],
    ),
  );
}

/// The dry-run preview, or what the applied import changed (#34):
/// per-entity figures, warnings and passwordless accounts, as the
/// web report card prints them.
class ConfigReportCard extends StatelessWidget {
  const ConfigReportCard({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return BlocSelector<
      ConfigTransferCubit,
      ConfigTransferState,
      ConfigReportViewDto?
    >(
      selector: (state) => state.preview == null
          ? null
          : ConfigReportViewDto.fromReport(state.preview!, t),
      builder: (context, report) {
        if (report == null) return const SizedBox.shrink();
        return FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(report.title, style: flowText(Tk.tSm, w: FontWeight.w600)),
              const SizedBox(height: Tk.s2),
              Text(
                report.body,
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s2),
              for (final row in report.rows) ConfigReportRow(row: row),
              if (report.accountsNeedingPassword.isNotEmpty)
                ConfigReportList(
                  title: t('configTransfer.accountsTitle'),
                  body: t('configTransfer.accountsBody'),
                  items: report.accountsNeedingPassword,
                ),
              if (report.warnings.isNotEmpty)
                ConfigReportList(
                  title: t('configTransfer.warningsTitle'),
                  items: report.warnings,
                ),
            ],
          ),
        );
      },
    );
  }
}
