part of '../archive_screens.dart';

extension _ArchiveItemViewParts1 on _ArchiveItemView {
  ArchiveItemScreen get w => screen;

  Future<void> _upload(BuildContext context) async {
    final cubit = context.read<ArchiveItemCubit>();
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile();
    } catch (_) {
      return;
    }
    if (f == null) return;
    await cubit.upload(f.name, await f.readAsBytes());
  }

  Future<void> _download(BuildContext context, PayloadDto f) async {
    final bytes = await context.read<ArchiveItemCubit>().download('${f.value('id')}');
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(
        fileName: '${f.value('fileName')}',
        bytes: Uint8List.fromList(bytes),
      );
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
    }
  }

  Future<void> _link(BuildContext context) async {
    final t = context.read<LocaleCubit>().state;
    final cubit = context.read<ArchiveItemCubit>();
    final ctl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('archive.link')),
        content: SingleChildScrollView(
          child: FlowField(
            label: t('archive.linkPlaceholder'),
            controller: ctl,
            hint: 'CDV-F1-2026-00001',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(t('archive.link')),
          ),
        ],
      ),
    );
    if (ok != true || ctl.text.trim().isEmpty) return;
    await cubit.link(ctl.text.trim());
  }

  Future<void> _delete(BuildContext context) async {
    final t = context.read<LocaleCubit>().state;
    final cubit = context.read<ArchiveItemCubit>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('delete')),
        content: SingleChildScrollView(child: Text(t('archive.deleteConfirm'))),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(t('confirm')),
          ),
        ],
      ),
    );
    if (ok != true) return;
    if (await cubit.delete() && context.mounted) context.safePop<Object?>();
  }
}
