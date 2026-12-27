part of '../signature_section.dart';

extension _SignatureViewStateParts1 on _SignatureViewState {
  Strings get t => context.read<LocaleCubit>().state;

  Future<void> _rename(SignatureCubit cubit, PayloadDto item) async {
    final controller = TextEditingController(text: '${item.value('label') ?? ''}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('account.signatureRename')),
        content: SingleChildScrollView(
          child: FlowField(
            label: t('account.signatureLabel'),
            controller: controller,
            rtlAware: true,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(t('save')),
          ),
        ],
      ),
    );
    if (ok == true) await cubit.rename(item, controller.text);
    controller.dispose();
  }

  Future<void> _uploadPhoto() async {
    final cubit = context.read<SignatureCubit>();
    final notice = context.read<NoticeCubit>();
    fp.PlatformFile? f;
    try {
      // The image picker is the camera and the gallery, as the platform offers them.
      f = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return;
    }
    if (f == null) return; // Nothing chosen: that is a cancel, not a failure.
    final bytes = await f.readAsBytes();
    if (bytes.length > 20 * 1024 * 1024) {
      notice.show('actionsSignatureTooLarge');
      return;
    }
    if (await cubit.draftFromPhoto(bytes) && _isMounted) {
      _updateState(() => _padEpoch++);
    }
  }

  Widget _picture(List<int>? bytes, {double height = 64}) => LayoutBuilder(
    builder: (context, box) => Container(
      height: height,
      width: box.maxWidth.isFinite ? box.maxWidth.clamp(0.0, 200.0) : 140,
      padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
      decoration: BoxDecoration(
        // Signatures are ink on paper; they read on white in either theme.
        color: const Color(0xFFFFFFFF),
        border: Border.all(color: Palette.borderStrong),
        borderRadius: BorderRadius.circular(Tk.rMd),
      ),
      child: bytes == null
          ? const Icon(LucideIcons.penLine, size: 20, color: Color(0xFF111111))
          : Image.memory(
              Uint8List.fromList(bytes),
              fit: BoxFit.contain,
              errorBuilder: (_, _, _) => const Icon(
                LucideIcons.penLine,
                size: 20,
                color: Color(0xFF111111),
              ),
            ),
    ),
  );
}
