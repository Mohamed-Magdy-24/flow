import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_geometry.dart';

/// The wires between the drawn nodes: the walked path lit, the wire
/// the paper is on carrying a travelling dash, what is ahead dashed
/// and the branch not taken dimmed.
class CycleWirePainter extends CustomPainter {
  const CycleWirePainter({
    required this.graph,
    required this.byId,
    required this.phase,
  });
  final CycleGraphData graph;
  final Map<String, Offset> byId;
  final double phase;

  @override
  bool shouldRepaint(CycleWirePainter old) =>
      old.graph != graph || old.phase != phase;

  @override
  void paint(Canvas canvas, Size size) {
    for (final edge in graph.edges) {
      final from = byId[edge.from];
      final to = byId[edge.to];
      if (from == null || to == null) continue;
      final path = _path(from, to);
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round;
      switch (edge.state) {
        case CycleEdgeState.taken:
          paint
            ..color = Palette.accent
            ..strokeWidth = 2.2;
          canvas.drawPath(path, paint);
        case CycleEdgeState.current:
          paint
            ..color = Palette.accent
            ..strokeWidth = 2.2;
          canvas.drawPath(path, paint);
          // The travelling dash: the paper is on this wire now.
          final flow = Paint()
            ..style = PaintingStyle.stroke
            ..strokeCap = StrokeCap.round
            ..color = Palette.accentStrong
            ..strokeWidth = 2.8;
          _dashed(canvas, path, flow, 7, 13, phase * 20);
        case CycleEdgeState.upcoming:
          paint
            ..color = Palette.borderStrong.withValues(alpha: 0.75)
            ..strokeWidth = 1.6;
          _dashed(canvas, path, paint, 5, 5, 0);
        case CycleEdgeState.notTaken:
          paint
            ..color = Palette.rule.withValues(alpha: 0.55)
            ..strokeWidth = 1.6;
          _dashed(canvas, path, paint, 2, 6, 0);
      }
      // Arrowhead at the arriving end, pointing along the wire.
      final metric = path.computeMetrics().firstOrNull;
      if (metric != null && metric.length > 0) {
        final tangent = metric.getTangentForOffset(metric.length);
        if (tangent != null) {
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
          canvas.drawPath(
            head,
            Paint()
              ..color = edge.state == CycleEdgeState.notTaken
                  ? Palette.rule
                  : Palette.borderStrong,
          );
        }
      }
    }
  }

  Path _path(Offset from, Offset to) {
    final x1 = from.dx + cycleNodeWidth;
    final y1 = from.dy + cycleNodeHeight / 2;
    final x2 = to.dx;
    final y2 = to.dy + cycleNodeHeight / 2;
    final path = Path();
    if (x2 >= x1 - 8) {
      final bend = math.max(40.0, (x2 - x1).abs() / 2);
      path
        ..moveTo(x1, y1)
        ..cubicTo(x1 + bend, y1, x2 - bend, y2, x2, y2);
    } else {
      final bx1 = from.dx + cycleNodeWidth / 2;
      final by1 = from.dy + cycleNodeHeight;
      final bx2 = to.dx + cycleNodeWidth / 2;
      final by2 = to.dy + cycleNodeHeight;
      final sag = math.max(by1, by2) + 48;
      path
        ..moveTo(bx1, by1)
        ..cubicTo(bx1, sag, bx2, sag, bx2, by2);
    }
    return path;
  }

  void _dashed(
    Canvas canvas,
    Path path,
    Paint paint,
    double dash,
    double gap,
    double offset,
  ) {
    for (final metric in path.computeMetrics()) {
      var distance = -offset % (dash + gap);
      while (distance < metric.length) {
        final start = math.max(0.0, distance);
        final end = math.min(metric.length, distance + dash);
        if (end > start) canvas.drawPath(metric.extractPath(start, end), paint);
        distance += dash + gap;
      }
    }
  }
}
