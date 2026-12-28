import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/productivity/reports_cubit.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';

/// The reports card, mirroring the web tools page: papers by
/// department, papers by person and the audit-log export, each in
/// CSV, XLSX and PDF. The server gates every download; a refusal is
/// the cubit's notice, and no file is saved.
class ReportDownloadsCard extends StatelessWidget {
  const ReportDownloadsCard({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            strings('productivity.reports'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          for (final kind in ReportKind.values)
            ReportDownloadRow(strings: strings, kind: kind),
        ],
      ),
    );
  }
}

/// One report: its name and the three format buttons.
class ReportDownloadRow extends StatelessWidget {
  const ReportDownloadRow({
    super.key,
    required this.strings,
    required this.kind,
  });

  final Strings strings;
  final ReportKind kind;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s4),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(strings(kind.labelKey), style: flowText(Tk.tSm)),
          const SizedBox(height: Tk.s2),
          Wrap(
            spacing: Tk.s2,
            children: [
              for (final format in ReportFormat.values)
                ReportFormatButton(kind: kind, format: format),
            ],
          ),
        ],
      ),
    );
  }
}

/// One format button: downloads through the cubit, then hands the
/// bytes to the same save dialog every other download uses.
class ReportFormatButton extends StatelessWidget {
  const ReportFormatButton({
    super.key,
    required this.kind,
    required this.format,
  });

  final ReportKind kind;
  final ReportFormat format;

  @override
  Widget build(BuildContext context) {
    final anyBusy = context.select<ReportsCubit, bool>(
      (cubit) => cubit.state.downloading != null,
    );
    return OutlinedButton.icon(
      icon: const Icon(LucideIcons.download, size: 16),
      label: Text(format.label),
      onPressed: anyBusy ? null : () => _save(context),
    );
  }

  Future<void> _save(BuildContext context) async {
    final notice = context.read<NoticeCubit>();
    final bytes = await context.read<ReportsCubit>().download(kind, format);
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(
        fileName: kind.fileName(format),
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform: say so, never let the person
      // believe the file landed on the device.
      notice.show('extrasFailed');
    }
  }
}
