import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/flow_mark_painter.dart';
import 'package:flow_mobile/core/theme/flow_mark_paper_paint.dart';

void paintFlowMark(Canvas canvas, Size size, FlowMarkPainter painter) {
  final k = size.width;
  Offset at(Offset o) => Offset(o.dx * k, o.dy * k);
  const centre = Offset(0.5, 0.5);
  final t = painter.phase;
  final angle = t == null ? 0.0 : (math.pi / 2) * t;

  Offset orbit(Offset o) {
    final d = o - centre;
    final c = math.cos(angle);
    final s = math.sin(angle);
    return centre + Offset(d.dx * c - d.dy * s, d.dx * s + d.dy * c);
  }

  double ease(double v) => v * v * (3 - 2 * v);

  canvas.drawCircle(
    at(centre),
    FlowMarkPainter.outerRing * k,
    Paint()
      ..color = painter.line.withValues(alpha: painter.line.a * 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = math.max(1.0, 0.0065 * k),
  );
  final dashPaint = Paint()
    ..color = painter.accent.withValues(alpha: painter.accent.a * 0.75)
    ..style = PaintingStyle.stroke
    ..strokeWidth = math.max(1.0, 0.007 * k)
    ..strokeCap = StrokeCap.round;
  const dashes = 36;
  for (var i = 0; i < dashes; i++) {
    canvas.drawArc(
      Rect.fromCircle(
        center: at(centre),
        radius: FlowMarkPainter.innerRing * k,
      ),
      angle + i * 2 * math.pi / dashes,
      2 * math.pi / dashes * 0.55,
      false,
      dashPaint,
    );
  }

  const diagonal = FlowMarkPainter.outerRing / math.sqrt2;
  final stages = <(Offset, double, bool)>[
    (
      const Offset(0.5, 0.5 - FlowMarkPainter.outerRing),
      FlowMarkPainter.cardinalRadius,
      true,
    ),
    (
      const Offset(0.5 + diagonal, 0.5 - diagonal),
      FlowMarkPainter.diagonalRadius,
      false,
    ),
    (
      const Offset(0.5 + FlowMarkPainter.outerRing, 0.5),
      FlowMarkPainter.cardinalRadius,
      true,
    ),
    (
      const Offset(0.5 + diagonal, 0.5 + diagonal),
      FlowMarkPainter.diagonalRadius,
      false,
    ),
    (
      const Offset(0.5, 0.5 + FlowMarkPainter.outerRing),
      FlowMarkPainter.cardinalRadius,
      true,
    ),
    (
      const Offset(0.5 - diagonal, 0.5 + diagonal),
      FlowMarkPainter.diagonalRadius,
      false,
    ),
    (
      const Offset(0.5 - FlowMarkPainter.outerRing, 0.5),
      FlowMarkPainter.cardinalRadius,
      true,
    ),
    (
      const Offset(0.5 - diagonal, 0.5 - diagonal),
      FlowMarkPainter.diagonalRadius,
      false,
    ),
  ];
  Offset edgePoint(Offset nodeCentre) {
    final direction = nodeCentre - centre;
    final unit = direction / direction.distance;
    final edge = math.min(
      (FlowMarkPainter.docRight - 0.5) / unit.dx.abs().clamp(0.001, 1.0),
      (FlowMarkPainter.docBottom - 0.5) / unit.dy.abs().clamp(0.001, 1.0),
    );
    return centre + unit * edge;
  }

  final accentStrength = t == null
      ? 1.0
      : ease((t / 0.06).clamp(0.0, 1.0)) *
            (t < 0.86 ? 1.0 : 1 - ease(((t - 0.86) / 0.08).clamp(0.0, 1.0)));
  final nodes = <(Offset, double, bool, bool, double, double)>[];
  for (var i = 0; i < stages.length; i++) {
    final (base, radius, cardinal) = stages[i];
    final nodeCentre = orbit(base);
    final edge = edgePoint(nodeCentre);
    final direction = nodeCentre - centre;
    final unit = direction / direction.distance;
    final spokeStart = nodeCentre - unit * (radius + 0.01);
    if (t == null) {
      canvas.drawLine(
        at(spokeStart),
        at(edge),
        Paint()
          ..color = painter.line.withValues(alpha: painter.line.a * 0.75)
          ..strokeWidth = math.max(1.0, 0.0055 * k),
      );
      nodes.add((nodeCentre, radius, cardinal, i == 1, 1.0, 1.0));
      continue;
    }
    final start = i * (400 / 3600);
    final drawn = ease(((t - start) / 0.10).clamp(0.0, 1.0));
    final fade = t < 0.86 ? 1.0 : 1 - ease(((t - 0.86) / 0.08).clamp(0.0, 1.0));
    final awake = drawn * fade;
    if (drawn > 0) {
      canvas.drawLine(
        at(spokeStart),
        at(Offset.lerp(spokeStart, edge, drawn)!),
        Paint()
          ..color = painter.line.withValues(alpha: painter.line.a * 0.7 * fade)
          ..strokeWidth = math.max(1.0, 0.0055 * k),
      );
    }
    final pop = 1 + 0.18 * math.sin(math.pi * drawn) * fade;
    final scale = (0.82 + 0.18 * awake) * pop;
    nodes.add((nodeCentre, radius * scale, cardinal, i == 1, awake, fade));
    if (drawn > 0 && drawn < 1) {
      canvas.drawCircle(
        at(Offset.lerp(nodeCentre, edge, drawn)!),
        0.012 * k,
        Paint()
          ..color = painter.accent.withValues(alpha: math.sin(math.pi * drawn)),
      );
    }
  }
  paintFlowMarkPaper(canvas, k, t, painter, nodes, accentStrength);
}
