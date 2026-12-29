import 'package:material_ui/material_ui.dart';

/// The enrollment QR, drawn from the modules the server sent: one string per
/// row of `0`/`1`. Painted rather than fetched so the secret never leaves the
/// screen as an image request, and always black on white so every scanner
/// reads it in either theme.
class TwoFactorQr extends StatelessWidget {
  const TwoFactorQr({
    super.key,
    required this.modules,
    required this.label,
    this.size = 192,
  });

  final List<String> modules;
  final String label;
  final double size;

  @override
  Widget build(BuildContext context) => Semantics(
    image: true,
    label: label,
    child: SizedBox(
      width: size,
      height: size,
      child: CustomPaint(painter: _QrPainter(modules)),
    ),
  );
}

class _QrPainter extends CustomPainter {
  const _QrPainter(this.modules);

  final List<String> modules;

  @override
  void paint(Canvas canvas, Size size) {
    final quiet = 2;
    final cells = modules.length + quiet * 2;
    if (cells <= quiet * 2) return;
    final cell = size.width / cells;
    canvas.drawRect(Offset.zero & size, Paint()..color = Colors.white);
    final ink = Paint()..color = Colors.black;
    for (var y = 0; y < modules.length; y++) {
      final row = modules[y];
      for (var x = 0; x < row.length; x++) {
        if (row[x] != '1') continue;
        canvas.drawRect(
          Rect.fromLTWH((x + quiet) * cell, (y + quiet) * cell, cell, cell),
          ink,
        );
      }
    }
  }

  @override
  bool shouldRepaint(_QrPainter old) => old.modules != modules;
}
