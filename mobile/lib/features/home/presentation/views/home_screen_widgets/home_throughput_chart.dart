import 'package:flow_mobile/core/theme/theme.dart';
import 'package:material_ui/material_ui.dart';

/// Submitted/approved monthly lines in the hero card. The DTO only
/// supplies a series when there is a history worth drawing.
class HomeThroughputChart extends StatelessWidget {
  const HomeThroughputChart({
    super.key,
    required this.submitted,
    required this.approved,
  });

  final List<double> submitted;
  final List<double> approved;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: (MediaQuery.sizeOf(context).width * 0.25).clamp(72.0, 150.0),
    width: double.infinity,
    child: CustomPaint(painter: _HomeLinePainter(submitted, approved)),
  );
}

class _HomeLinePainter extends CustomPainter {
  _HomeLinePainter(this.a, this.b);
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
  bool shouldRepaint(_HomeLinePainter o) => o.a != a || o.b != b;
}
