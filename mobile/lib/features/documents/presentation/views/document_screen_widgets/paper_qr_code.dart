import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';

/// The QR modules the server sent, drawn as cells — no QR library on the
/// phone, and the label always points where the server said.
class PaperQrCode extends StatelessWidget {
  const PaperQrCode({super.key, required this.modules, this.size = 112});

  final List<String> modules;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    color: Colors.white,
    padding: const EdgeInsets.all(6),
    child: CustomPaint(painter: _QrPainter(modules)),
  );
}

class _QrPainter extends CustomPainter {
  const _QrPainter(this.modules);

  final List<String> modules;

  @override
  void paint(Canvas canvas, Size size) {
    if (modules.isEmpty) return;
    final cell = size.width / modules.length;
    final paint = Paint()..color = Colors.black;
    for (var y = 0; y < modules.length; y++) {
      final row = modules[y];
      for (var x = 0; x < row.length; x++) {
        if (row[x] == '1') {
          canvas.drawRect(Rect.fromLTWH(x * cell, y * cell, cell, cell), paint);
        }
      }
    }
  }

  @override
  bool shouldRepaint(_QrPainter old) => old.modules != modules;
}

/// The QR label beside the paper: scan to open it, number underneath.
class PaperQrLabel extends StatelessWidget {
  const PaperQrLabel({super.key, required this.extras, required this.t});

  final PaperExtrasDto extras;
  final Strings t;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      PaperQrCode(modules: extras.qrModules, size: 112),
      const SizedBox(width: Tk.s3),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('extrasQrHint'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
            if (extras.number != null)
              Text(extras.number!, style: flowText(Tk.tMd, w: FontWeight.w700)),
          ],
        ),
      ),
    ],
  );
}
