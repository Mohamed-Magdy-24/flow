part of '../document_screen.dart';

extension _DocumentViewParts3 on _DocumentView {
  Future<void> _uploadAttachment(
    BuildContext context, {
    String? slotKey,
  }) async {
    final cubit = _cubit(context);
    final notice = _notice(context);
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile();
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return;
    }
    if (f == null) return; // Nothing chosen: that is a cancel, not a failure.
    await cubit.uploadAttachment(
      f.name,
      await f.readAsBytes(),
      slotKey: slotKey,
    );
  }

  Future<void> _downloadAttachment(
    BuildContext context,
    Map<String, dynamic> a,
  ) async {
    final cubit = _cubit(context);
    final bytes = await cubit.attachmentBytes('${a['id']}');
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(
        fileName: '${a['fileName']}',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
    }
  }

  Future<void> _downloadPdfForm(
    BuildContext context,
    String mode,
    String number,
  ) async {
    final bytes = await _cubit(context).pdfFormBytes(mode);
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(
        fileName: '$number-$mode.pdf',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
    }
  }

  Future<void> _forward(BuildContext context) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final id = await pickPerson(context, title: t('g.forwardTitle'));
    if (id == null) return;
    await cubit.forward(id);
  }

  Future<void> _reassign(BuildContext context, Map<String, dynamic> doc) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final id = await pickPerson(context, title: t('g.reassignTitle'));
    if (id == null) return;
    await cubit.reassign(doc['version'], id);
  }

  Future<void> _deleteDraft(
    BuildContext context,
    Map<String, dynamic> doc,
  ) async {
    final t = _t(context);
    final cubit = _cubit(context);
    if (!await confirmDialog(
      context,
      t,
      icon: LucideIcons.trash2,
      title: t('g.deleteTitle'),
      body: t('g.deleteBody'),
      danger: true,
    )) {
      return;
    }
    if (await cubit.deleteDraft(doc['version']) && context.mounted) {
      Navigator.of(context).pop();
    }
  }

  Future<void> _breakGlass(BuildContext context) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final r = await askFields(
      context,
      t,
      icon: LucideIcons.triangleAlert,
      title: t('g.glassTitle'),
      body: t('g.glassBody'),
      labels: ['${t('g.reason')} (${t('g.reasonHint')})'],
      minLen: 10,
    );
    if (r == null) return;
    await cubit.breakGlass(r[0]);
  }
}
