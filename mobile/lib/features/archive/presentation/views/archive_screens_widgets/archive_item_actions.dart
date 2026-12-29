import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_item_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// What a person can do to the record, through its cubit. The dialogs
/// live here so the widgets above only render.
class ArchiveItemActions {
  const ArchiveItemActions(this._context);

  final BuildContext _context;

  ArchiveItemCubit get _cubit => _context.read<ArchiveItemCubit>();
  Strings get _strings => _context.read<LocaleCubit>().state;

  Future<void> upload() async {
    final notice = _context.read<NoticeCubit>();
    fp.PlatformFile? file;
    try {
      file = await fp.FilePicker.pickFile();
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return;
    }
    if (file == null) return;
    await _cubit.upload(file.name, await file.readAsBytes());
  }

  Future<void> download(ArchiveFileDto file) async {
    final notice = _context.read<NoticeCubit>();
    final bytes = await _cubit.download(file.id);
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(
        fileName: file.fileName,
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform: say so, never let the person
      // believe the file landed on the device.
      notice.show('extrasFailed');
    }
  }

  Future<void> link() async {
    final controller = TextEditingController();
    final ok = await showDialog<bool>(
      context: _context,
      builder: (dialogContext) =>
          ArchiveLinkDialog(strings: _strings, controller: controller),
    );
    if (ok != true || controller.text.trim().isEmpty) return;
    await _cubit.link(controller.text.trim());
  }

  Future<void> delete() async {
    final ok = await showDialog<bool>(
      context: _context,
      builder: (dialogContext) => ArchiveDeleteDialog(strings: _strings),
    );
    if (ok != true) return;
    if (await _cubit.delete() && _context.mounted) {
      FlowPop.safePop<Object?>(_context);
    }
  }
}

/// Linking a live document by its number.
class ArchiveLinkDialog extends StatelessWidget {
  const ArchiveLinkDialog({
    super.key,
    required this.strings,
    required this.controller,
  });

  final Strings strings;
  final TextEditingController controller;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(strings('archive.link')),
    content: SingleChildScrollView(
      child: FlowField(
        label: strings('archive.linkPlaceholder'),
        required: true,
        controller: controller,
        hint: 'CDV-F1-2026-00001',
      ),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: Text(strings('cancel')),
      ),
      FilledButton(
        onPressed: () => Navigator.pop(context, true),
        child: Text(strings('archive.link')),
      ),
    ],
  );
}

/// Confirming the record's deletion.
class ArchiveDeleteDialog extends StatelessWidget {
  const ArchiveDeleteDialog({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(strings('delete')),
    content: SingleChildScrollView(
      child: Text(strings('archive.deleteConfirm')),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: Text(strings('cancel')),
      ),
      FilledButton(
        onPressed: () => Navigator.pop(context, true),
        child: Text(strings('confirm')),
      ),
    ],
  );
}
