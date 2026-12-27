import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/portal/presentation/cubit/portal_cubit.dart';
import 'package:flow_mobile/features/portal/presentation/dtos/portal_view_dto.dart';

/// The reason a reject or cancel records on the portal.
class PortalReasonDialog extends StatefulWidget {
  const PortalReasonDialog({super.key, required this.action});

  final PortalAction action;

  @override
  State<PortalReasonDialog> createState() => _PortalReasonDialogState();
}

class _PortalReasonDialogState extends State<PortalReasonDialog> {
  final _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return AlertDialog(
      title: Text(t(widget.action.labelKey)),
      content: FlowField(
        label: t('portal.reason'),
        controller: _controller,
        hint: t('portal.reasonHint'),
        rtlAware: true,
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(t('cancel')),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(_controller.text.trim()),
          child: Text(t(widget.action.labelKey)),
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
    final bytes = await context.read<PortalCubit>().paperPdf(id, paper.uuid);
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(
        fileName: 'eta-${paper.uuid}.pdf',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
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
