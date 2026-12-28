import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';

/// The wires between the cards, drawn the cycle board's way: out of the
/// right side, into the left, sagging below when a wire runs backwards.
/// A wire the test route took is lit in the accent.
class AutomationCanvasWirePainter extends CustomPainter {
  const AutomationCanvasWirePainter({required this.edges});

  final List<AutomationCanvasEdgeDto> edges;

  @override
  bool shouldRepaint(AutomationCanvasWirePainter old) => old.edges != edges;

  @override
  void paint(Canvas canvas, Size size) {
    for (final edge in edges) {
      final path = _path(edge.from, edge.to);
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..color = edge.simulated ? Palette.accent : Palette.borderStrong
        ..strokeWidth = edge.simulated ? 2.4 : 1.6;
      canvas.drawPath(path, paint);
      _arrow(canvas, path, paint.color);
    }
  }

  Path _path(Offset from, Offset to) {
    final x1 = from.dx + automationNodeWidth;
    final y1 = from.dy + automationNodeHeight / 2;
    final x2 = to.dx;
    final y2 = to.dy + automationNodeHeight / 2;
    final path = Path();
    if (x2 >= x1 - 8) {
      final bend = math.max(40.0, (x2 - x1).abs() / 2);
      path
        ..moveTo(x1, y1)
        ..cubicTo(x1 + bend, y1, x2 - bend, y2, x2, y2);
    } else {
      final bx1 = from.dx + automationNodeWidth / 2;
      final by1 = from.dy + automationNodeHeight;
      final bx2 = to.dx + automationNodeWidth / 2;
      final by2 = to.dy + automationNodeHeight;
      final sag = math.max(by1, by2) + 48;
      path
        ..moveTo(bx1, by1)
        ..cubicTo(bx1, sag, bx2, sag, bx2, by2);
    }
    return path;
  }

  void _arrow(Canvas canvas, Path path, Color color) {
    final metric = path.computeMetrics().firstOrNull;
    if (metric == null || metric.length == 0) return;
    final tangent = metric.getTangentForOffset(metric.length);
    if (tangent == null) return;
    final angle = math.atan2(tangent.vector.dy, tangent.vector.dx);
    final tip = tangent.position;
    final head = Path()
      ..moveTo(tip.dx, tip.dy)
      ..lineTo(
        tip.dx - 9 * math.cos(angle - 0.42),
        tip.dy - 9 * math.sin(angle - 0.42),
      )
      ..lineTo(
        tip.dx - 9 * math.cos(angle + 0.42),
        tip.dy - 9 * math.sin(angle + 0.42),
      )
      ..close();
    canvas.drawPath(head, Paint()..color = color);
  }
}

/// The side a wire leaves by, written on the wire: True, False, Repeat,
/// Done — the web board's port words.
class AutomationCanvasBranchChip extends StatelessWidget {
  const AutomationCanvasBranchChip({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: Tk.s2, vertical: Tk.s1),
    decoration: BoxDecoration(
      color: Palette.surfaceMuted,
      borderRadius: BorderRadius.circular(Tk.rPill),
      border: Border.all(color: Palette.rule),
    ),
    child: Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
  );
}
