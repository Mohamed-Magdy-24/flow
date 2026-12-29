import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/text_entry_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/portal/presentation/cubit/portal_cubit.dart';
import 'package:flow_mobile/features/portal/presentation/dtos/portal_view_dto.dart';

/// The reason a reject or cancel records on the portal.
class PortalReasonDialog extends StatelessWidget {
  const PortalReasonDialog({super.key, required this.action});

  final PortalAction action;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => TextEntryCubit(),
    child: PortalReasonDialogBody(action: action),
  );
}

/// The reason prompt; the reason lives in [TextEntryCubit].
class PortalReasonDialogBody extends StatelessWidget {
  const PortalReasonDialogBody({super.key, required this.action});

  final PortalAction action;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return AlertDialog(
      title: Text(t(action.labelKey)),
      content: FlowField(
        label: t('portal.reason'),
        optional: true,
        initialValue: '',
        onChanged: context.read<TextEntryCubit>().changed,
        hint: t('portal.reasonHint'),
        rtlAware: true,
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(t('cancel')),
        ),
        FilledButton(
          onPressed: () =>
              Navigator.of(context).pop(context.read<TextEntryCubit>().trimmed),
          child: Text(t(action.labelKey)),
        ),
      ],
    );
  }
}

/// Opening a paper's PDF and controlling a paper, through the cubit. The
/// list is re-read afterwards by the screen, so what it shows is the
/// portal's own state, not a guess made here.
class PortalPaperActions {
  const PortalPaperActions({required this.connectionId, required this.reload});

  final String? Function() connectionId;
  final Future<void> Function() reload;

  Future<void> openPdf(BuildContext context, PortalPaperDto paper) async {
    final id = connectionId();
    if (id == null) return;
    final notice = context.read<NoticeCubit>();
    final bytes = await context.read<PortalCubit>().paperPdf(id, paper.uuid);
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(
        fileName: 'eta-${paper.uuid}.pdf',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform: say so, never let the person
      // believe the file landed on the device.
      notice.show('extrasFailed');
    }
  }

  Future<void> act(
    BuildContext context,
    PortalPaperDto paper,
    PortalAction action,
  ) async {
    final id = connectionId();
    if (id == null) return;
    String? reason;
    if (action.needsReason) {
      reason = await showDialog<String>(
        context: context,
        builder: (_) => PortalReasonDialog(action: action),
      );
      if (reason == null || reason.isEmpty || !context.mounted) return;
    }
    final ok = await context.read<PortalCubit>().act(
      id,
      paper.uuid,
      action: action.value,
      reason: reason,
    );
    if (ok && context.mounted) await reload();
  }
}
