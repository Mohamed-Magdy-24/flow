import 'dart:typed_data';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section_widgets/signature_picture.dart';

/// The upload button and, once a picture is extracted, the signature
/// exactly as it will be stored.
class SignatureDraftUpload extends StatelessWidget {
  const SignatureDraftUpload({
    super.key,
    required this.strings,
    required this.draft,
    required this.busy,
    required this.onUploadPhoto,
  });

  final Strings strings;
  final Uint8List? draft;
  final bool busy;
  final VoidCallback onUploadPhoto;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: TextButton.icon(
          onPressed: busy ? null : onUploadPhoto,
          icon: const Icon(LucideIcons.upload, size: 16),
          label: Text(strings('actionsSignatureUpload')),
        ),
      ),
      if (draft != null) ...[
        const SizedBox(height: Tk.s2),
        SignaturePicture(bytes: draft!, height: 88),
      ],
    ],
  );
}
