import 'dart:typed_data';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';

/// A signature's picture on its paper: signatures are ink on paper, so
/// they read on white in either theme. No picture yet shows the pen.
class SignaturePicture extends StatelessWidget {
  const SignaturePicture({super.key, required this.bytes, this.height = 64});

  final List<int>? bytes;
  final double height;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, box) => Container(
        height: height,
        width: box.maxWidth.isFinite ? box.maxWidth.clamp(0.0, 200.0) : 140,
        padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFFFF),
          border: Border.all(color: Palette.borderStrong),
          borderRadius: BorderRadius.circular(Tk.rMd),
        ),
        child: bytes == null
            ? const Icon(
                LucideIcons.penLine,
                size: 20,
                color: Color(0xFF111111),
              )
            : Image.memory(
                Uint8List.fromList(bytes!),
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
}
