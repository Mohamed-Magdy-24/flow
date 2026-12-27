part of '../document_screen.dart';

extension _DocumentViewParts1 on _DocumentView {
  DocumentCubit _cubit(BuildContext c) => c.read<DocumentCubit>();
  Strings _t(BuildContext c) => c.read<LocaleCubit>().state;
  NoticeCubit _notice(BuildContext c) => c.read<NoticeCubit>();

  /// Approving: a stage that requires a signature will not accept one that was not drawn, so the
  /// pad comes up and the approve button stays disabled until something is on it. A signature drawn
  /// here is saved to the account first, like the web, and signs every approval after this one.
  Future<void> _approve(BuildContext context, PayloadDto doc) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final onFile = doc.boolean('signatureOnFile') == true;
    final required = doc.boolean('signatureRequired') == true;
    String? drawn;
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, setLocal) => AlertDialog(
          title: Text(t('actionsApproveTitle')),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  required && !onFile
                      ? t('actionsApproveNeedsSignature')
                      : t('actionsApproveBody'),
                  style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                ),
                const SizedBox(height: Tk.s3),
                if (onFile)
                  // The sentence names the person and their Flow ID, so it is filled from the account
                  // rather than printed with its placeholders showing.
                  FutureBuilder<PayloadDto>(
                    future: context.read<ProfileRepository>().me(),
                    builder: (c, snap) {
                      final me = snap.data;
                      if (me == null) return const FlowLoading(size: 28);
                      final name = '${me.value('fullName') ?? ''}';
                      final id = '${me.value('publicId') ?? ''}';
                      return Text(
                        t('actionsSignatureOnFile')
                            .replaceAll('{name}', name)
                            .replaceAll('{id}', id),
                        style: flowText(Tk.tSm, height: 1.5),
                      );
                    },
                  )
                else ...[
                  SignaturePad(
                    t: t,
                    onChanged: (v) => setLocal(() => drawn = v),
                  ),
                  Align(
                    alignment: AlignmentDirectional.centerStart,
                    child: TextButton.icon(
                      onPressed: () async {
                        final bytes = await _pickSignaturePicture(c);
                        if (bytes != null) setLocal(() => drawn = bytes);
                      },
                      icon: const Icon(LucideIcons.upload, size: 16),
                      label: Text(t('actionsSignatureUpload')),
                    ),
                  ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c, false),
              child: Text(t('cancel')),
            ),
            FilledButton(
              onPressed: required && !onFile && drawn == null
                  ? null
                  : () => Navigator.pop(c, true),
              child: Text(t('actionsApprove')),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    await cubit.approve(doc.value('version'), signature: onFile ? null : drawn);
  }
}
