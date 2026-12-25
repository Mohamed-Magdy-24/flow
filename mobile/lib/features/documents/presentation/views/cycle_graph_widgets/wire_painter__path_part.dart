part of '../cycle_graph.dart';

extension _WirePainterParts1 on _WirePainter {
  Path _path(Offset from, Offset to) {
    final x1 = from.dx + _nodeW;
    final y1 = from.dy + _nodeH / 2;
    final x2 = to.dx;
    final y2 = to.dy + _nodeH / 2;
    final path = Path();
    if (x2 >= x1 - 8) {
      final bend = math.max(40.0, (x2 - x1).abs() / 2);
      path
        ..moveTo(x1, y1)
        ..cubicTo(x1 + bend, y1, x2 - bend, y2, x2, y2);
    } else {
      final bx1 = from.dx + _nodeW / 2;
      final by1 = from.dy + _nodeH;
      final bx2 = to.dx + _nodeW / 2;
      final by2 = to.dy + _nodeH;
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
