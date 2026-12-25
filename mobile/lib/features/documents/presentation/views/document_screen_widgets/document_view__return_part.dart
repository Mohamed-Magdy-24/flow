part of '../document_screen.dart';

extension _DocumentViewParts2 on _DocumentView {
  /// Sending it back with a reason: to the writer, or to the accounts admin. The reason is required
  /// and the same length rule as the web applies, so a paper never comes back with nothing on it.
  Future<void> _return(BuildContext context, Map<String, dynamic> doc) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final comment = TextEditingController();
    final to = await showDialog<String>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, setLocal) => AlertDialog(
          title: Text(t('actionsReturnTitle')),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('actionsReturnBody'),
                  style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                ),
                const SizedBox(height: Tk.s3),
                FlowField(
                  label: t('actionsReturnComment'),
                  hint: t('actionsReturnHint'),
                  controller: comment,
                  maxLines: 4,
                  rtlAware: true,
                  onChanged: (_) => setLocal(() {}),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(c),
              child: Text(t('cancel')),
            ),
            TextButton(
              onPressed: _DocumentView._commentOk(comment.text)
                  ? () => Navigator.pop(c, 'creator')
                  : null,
              child: Text(t('actionsReturnToWriter')),
            ),
            FilledButton(
              onPressed: _DocumentView._commentOk(comment.text)
                  ? () => Navigator.pop(c, 'accounts_admin')
                  : null,
              child: Text(t('actionsSendToAdmin')),
            ),
          ],
        ),
      ),
    );
    if (to == null) return;
    await cubit.returnDocument(doc['version'], comment.text.trim(), to);
  }

  /// A picture of a signature instead of drawing one. The signature is
  /// extracted from the photo on the device — paper removed, ink cropped —
  /// and only that transparent PNG is sent; the photo itself never is, and
  /// a picture with no readable ink is refused rather than sent raw (the
  /// server stores PNG only).
  Future<String?> _pickSignaturePicture(BuildContext context) async {
    final notice = _notice(context);
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return null;
    }
    if (f == null) return null;
    final bytes = await f.readAsBytes();
    if (bytes.length > 20 * 1024 * 1024) {
      notice.show('actionsSignatureTooLarge');
      return null;
    }
    final extracted = await extractSignaturePng(bytes);
    if (extracted != null) return base64Encode(extracted);
    notice.show(
      signatureMimeOf(bytes) == null
          ? 'actionsSignatureType'
          : 'actionsSignatureTooLarge',
    );
    return null;
  }
}
