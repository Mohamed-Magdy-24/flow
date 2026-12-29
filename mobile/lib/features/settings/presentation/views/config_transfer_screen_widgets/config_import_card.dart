import 'dart:convert';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/config_transfer_cubit.dart';
import 'package:flow_mobile/features/settings/domain/config_transfer_file.dart';

/// What the import card prints, picked out of the cubit state.
typedef ConfigImportView = ({
  String? fileName,
  bool checking,
  bool canApply,
  bool applying,
});

/// Import card (#34): pick a configuration JSON file, the server
/// checks it with a dry run at once, then apply the checked file.
class ConfigImportCard extends StatelessWidget {
  const ConfigImportCard({super.key});

  Future<void> _pick(BuildContext context) async {
    final cubit = context.read<ConfigTransferCubit>();
    final file = await fp.FilePicker.pickFile(
      type: fp.FileType.custom,
      allowedExtensions: configFileExtensions,
    );
    if (file == null) return;
    final bytes = await file.readAsBytes();
    await cubit.picked(file.name, utf8.decode(bytes, allowMalformed: true));
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('configTransfer.importTitle'),
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('configTransfer.importBody'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          const SizedBox(height: Tk.s3),
          BlocSelector<
            ConfigTransferCubit,
            ConfigTransferState,
            ConfigImportView
          >(
            selector: (state) => (
              fileName: state.fileName,
              checking: state.checking,
              canApply: state.canApply,
              applying: state.applying,
            ),
            builder: (context, view) => ConfigImportActions(
              strings: t,
              view: view,
              onPick: () => _pick(context),
              onApply: () => context.read<ConfigTransferCubit>().apply(),
            ),
          ),
        ],
      ),
    );
  }
}

/// Choose a file, then apply it once it has been checked.
class ConfigImportActions extends StatelessWidget {
  const ConfigImportActions({
    super.key,
    required this.strings,
    required this.view,
    required this.onPick,
    required this.onApply,
  });

  final Strings strings;
  final ConfigImportView view;
  final VoidCallback onPick;
  final VoidCallback onApply;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      OutlinedButton(
        onPressed: view.checking ? null : onPick,
        child: Text(strings('configTransfer.chooseFile')),
      ),
      if (view.fileName case final name?) ...[
        const SizedBox(height: Tk.s2),
        Text(
          strings('configTransfer.chosen').replaceAll('{name}', name),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      ],
      if (view.checking) ...[
        const SizedBox(height: Tk.s2),
        Text(
          strings('configTransfer.checking'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      ],
      if (view.canApply || view.applying) ...[
        const SizedBox(height: Tk.s3),
        FilledButton(
          onPressed: view.canApply ? onApply : null,
          child: Text(
            strings(
              view.applying
                  ? 'configTransfer.applying'
                  : 'configTransfer.applyAction',
            ),
          ),
        ),
      ],
    ],
  );
}
