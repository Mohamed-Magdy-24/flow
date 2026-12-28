import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/config_transfer_cubit.dart';

/// Export card (#34): the whole configuration as one JSON file,
/// through the same save dialog every other download uses.
class ConfigExportCard extends StatelessWidget {
  const ConfigExportCard({super.key});

  Future<void> _export(BuildContext context) async {
    final notice = context.read<NoticeCubit>();
    final bytes = await context
        .read<ConfigTransferCubit>()
        .exportConfiguration();
    if (bytes == null) return;
    final day = DateTime.now().toIso8601String().substring(0, 10);
    try {
      await fp.FilePicker.saveFile(
        fileName: 'flow-configuration-$day.json',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform: say so, never let the person
      // believe the export landed on the device.
      notice.show('extrasFailed');
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('configTransfer.exportTitle'),
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('configTransfer.exportBody'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s3),
          BlocSelector<ConfigTransferCubit, ConfigTransferState, bool>(
            selector: (state) => state.exporting,
            builder: (context, exporting) => FilledButton(
              onPressed: exporting ? null : () => _export(context),
              child: Text(
                t(
                  exporting
                      ? 'configTransfer.exporting'
                      : 'configTransfer.exportAction',
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
