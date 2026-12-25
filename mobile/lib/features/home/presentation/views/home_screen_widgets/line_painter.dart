part of '../home_screen.dart';

class _LinePainter extends CustomPainter {
  _LinePainter(this.a, this.b);
  final List<double> a, b;
  @override
  void paint(Canvas canvas, Size size) {
    final top = [...a, ...b].fold<double>(1, (m, v) => v > m ? v : m);
    Path line(List<double> v) {
      final p = Path();
      for (var i = 0; i < v.length; i++) {
        final x = size.width * i / (v.length - 1);
        final y = size.height - (v[i] / top) * (size.height - 6) - 3;
        i == 0 ? p.moveTo(x, y) : p.lineTo(x, y);
      }
      return p;
    }

    canvas.drawPath(
      line(b),
      Paint()
        ..color = Palette.heroMuted.withValues(alpha: 0.6)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5,
    );
    canvas.drawPath(
      line(a),
      Paint()
        ..color = Palette.accent
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5,
    );
  }

  @override
  bool shouldRepaint(_LinePainter o) => o.a != a || o.b != b;
}
