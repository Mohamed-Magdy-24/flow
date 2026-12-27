import 'dart:convert';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/utils/signature_image.dart';

/// A picture of a signature instead of drawing one. The signature is
/// extracted from the photo on the device — paper removed, ink
/// cropped — and only that transparent PNG is sent; the photo itself
/// never is, and a picture with no readable ink is refused rather
/// than sent raw (the server stores PNG only).
Future<String?> pickSignaturePicture(
  BuildContext context,
  NoticeCubit notice,
) async {
  fp.PlatformFile? file;
  try {
    file = await fp.FilePicker.pickFile(type: fp.FileType.image);
  } catch (_) {
    notice.show('attachments.pickerUnavailable');
    return null;
  }
  if (file == null) return null;
  final bytes = await file.readAsBytes();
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
