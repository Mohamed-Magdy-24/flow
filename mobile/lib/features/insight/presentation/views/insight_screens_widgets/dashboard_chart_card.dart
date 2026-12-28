import 'dart:convert';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/dashboard_chart_dto.dart';

/// One bar of a dashboard chart: label and figure over a track whose
/// fill is the bar's share of the longest, in the theme's accent.
class DashboardBarRow extends StatelessWidget {
  const DashboardBarRow({super.key, required this.bar});

  final DashboardBarDto bar;

  @override
  Widget build(BuildContext context) => Semantics(
    label: '${bar.label}: ${bar.valueLabel}',
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: Tk.s2),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  bar.label,
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
              Text(
                bar.valueLabel,
                textDirection: TextDirection.ltr,
                style: flowText(Tk.tXs, color: Palette.muted),
              ),
            ],
          ),
          const SizedBox(height: Tk.s1),
          ClipRRect(
            borderRadius: BorderRadius.circular(Tk.rSm),
            child: SizedBox(
              height: Tk.s2,
              child: Stack(
                children: [
                  Positioned.fill(
                    child: ColoredBox(color: Palette.surfaceMuted),
                  ),
                  FractionallySizedBox(
                    widthFactor: bar.fraction,
                    child: ColoredBox(color: Palette.accent),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    ),
  );
}

/// A titled dashboard chart card (#34), the phone's reading of one of
/// the web's chart panels. An empty set says so, as the web does.
class DashboardChartCard extends StatelessWidget {
  const DashboardChartCard({
    super.key,
    required this.titleKey,
    required this.bars,
  });

  final String titleKey;
  final List<DashboardBarDto> bars;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(t(titleKey), style: flowText(Tk.tSm, w: FontWeight.w600)),
          if (bars.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: Tk.s2),
              child: Text(
                t('dashboardEmpty'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          for (final bar in bars) DashboardBarRow(bar: bar),
        ],
      ),
    );
  }
}

/// The dashboard CSV export (#34): the cubit asks the server's download
/// gate first and builds the file only when it allows; here the bytes
/// go to the same save dialog every other download uses.
class DashboardExportButton extends StatelessWidget {
  const DashboardExportButton({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: OutlinedButton.icon(
        icon: const Icon(LucideIcons.download, size: 18),
        label: Text(t('dashboardExport')),
        onPressed: () async {
          final notice = context.read<NoticeCubit>();
          final csv = await context.read<DepartmentsCubit>().exportCsv();
          if (csv == null) return;
          final day = DateTime.now().toIso8601String().substring(0, 10);
          try {
            await fp.FilePicker.saveFile(
              fileName: 'flow-dashboard-$day.csv',
              bytes: Uint8List.fromList(utf8.encode(csv)),
            );
          } catch (_) {
            // No save dialog on this platform: say so, never let the
            // person believe the export landed on the device.
            notice.show('extrasFailed');
          }
        },
      ),
    );
  }
}
