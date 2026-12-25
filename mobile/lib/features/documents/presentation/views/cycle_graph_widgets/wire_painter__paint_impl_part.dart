part of '../cycle_graph.dart';

extension _WirePainterParts2 on _WirePainter {
  void _paintImpl(Canvas canvas, Size size) {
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
}
