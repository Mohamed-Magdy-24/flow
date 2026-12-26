part of '../brand_widgets.dart';

void _paintFlowMarkPaper(
  Canvas canvas,
  double k,
  double? t,
  _FlowMarkPainter painter,
  List<(Offset, double, bool, bool, double, double)> nodes,
  double accentStrength,
) {
  Offset at(Offset o) => Offset(o.dx * k, o.dy * k);

  final doc = Path()
    ..moveTo(
      (_FlowMarkPainter.docLeft + _FlowMarkPainter.docRadius) * k,
      _FlowMarkPainter.docTop * k,
    )
    ..lineTo(
      (_FlowMarkPainter.docRight - _FlowMarkPainter.fold) * k,
      _FlowMarkPainter.docTop * k,
    )
    ..lineTo(
      _FlowMarkPainter.docRight * k,
      (_FlowMarkPainter.docTop + _FlowMarkPainter.fold) * k,
    )
    ..lineTo(
      _FlowMarkPainter.docRight * k,
      (_FlowMarkPainter.docBottom - _FlowMarkPainter.docRadius) * k,
    )
    ..quadraticBezierTo(
      _FlowMarkPainter.docRight * k,
      _FlowMarkPainter.docBottom * k,
      (_FlowMarkPainter.docRight - _FlowMarkPainter.docRadius) * k,
      _FlowMarkPainter.docBottom * k,
    )
    ..lineTo(
      (_FlowMarkPainter.docLeft + _FlowMarkPainter.docRadius) * k,
      _FlowMarkPainter.docBottom * k,
    )
    ..quadraticBezierTo(
      _FlowMarkPainter.docLeft * k,
      _FlowMarkPainter.docBottom * k,
      _FlowMarkPainter.docLeft * k,
      (_FlowMarkPainter.docBottom - _FlowMarkPainter.docRadius) * k,
    )
    ..lineTo(
      _FlowMarkPainter.docLeft * k,
      (_FlowMarkPainter.docTop + _FlowMarkPainter.docRadius) * k,
    )
    ..quadraticBezierTo(
      _FlowMarkPainter.docLeft * k,
      _FlowMarkPainter.docTop * k,
      (_FlowMarkPainter.docLeft + _FlowMarkPainter.docRadius) * k,
      _FlowMarkPainter.docTop * k,
    )
    ..close();
  canvas.drawPath(doc, Paint()..color = painter.paper);
  canvas.drawPath(
    Path()
      ..moveTo(
        (_FlowMarkPainter.docRight - _FlowMarkPainter.fold) * k,
        _FlowMarkPainter.docTop * k,
      )
      ..lineTo(
        (_FlowMarkPainter.docRight - _FlowMarkPainter.fold) * k,
        (_FlowMarkPainter.docTop + _FlowMarkPainter.fold) * k,
      )
      ..lineTo(
        _FlowMarkPainter.docRight * k,
        (_FlowMarkPainter.docTop + _FlowMarkPainter.fold) * k,
      )
      ..close(),
    Paint()..color = painter.accent,
  );
  canvas.drawPath(
    doc,
    Paint()
      ..color = painter.ink.withValues(alpha: painter.ink.a * 0.88)
      ..style = PaintingStyle.stroke
      ..strokeWidth = math.max(1.1, 0.013 * k)
      ..strokeJoin = StrokeJoin.round,
  );

  final linePaint = Paint()
    ..color = painter.muted.withValues(alpha: painter.muted.a * 0.9)
    ..strokeWidth = math.max(1.1, 0.014 * k)
    ..strokeCap = StrokeCap.round;
  for (final (y, endX) in [
    (0.425, 0.565),
    (0.475, 0.565),
    (0.525, 0.53),
  ]) {
    canvas.drawLine(at(Offset(0.435, y)), at(Offset(endX, y)), linePaint);
  }

  var badgeScale = 1.0;
  if (t != null) {
    final beat = (math.sin(2 * math.pi * 4 * t - math.pi / 2) + 1) / 2;
    badgeScale = 1 + 0.12 * beat;
    final ringPhase = (t * 4) % 1;
    canvas.drawCircle(
      at(_FlowMarkPainter.checkCentre),
      _FlowMarkPainter.checkRadius * (0.7 + 1.0 * ringPhase) * k,
      Paint()
        ..color = painter.accent.withValues(alpha: 0.5 * (1 - ringPhase))
        ..style = PaintingStyle.stroke
        ..strokeWidth = math.max(1.0, 0.008 * k),
    );
  }
  canvas.drawCircle(
    at(_FlowMarkPainter.checkCentre),
    (_FlowMarkPainter.checkRadius * badgeScale + 0.007) * k,
    Paint()..color = painter.paper,
  );
  canvas.drawCircle(
    at(_FlowMarkPainter.checkCentre),
    _FlowMarkPainter.checkRadius * badgeScale * k,
    Paint()..color = painter.accent,
  );
  Offset checkPoint(double dx, double dy) =>
      at(_FlowMarkPainter.checkCentre + Offset(dx, dy) * badgeScale);
  final checkStart = checkPoint(-0.022, 0.0);
  final checkMid = checkPoint(-0.007, 0.016);
  final checkEnd = checkPoint(0.024, -0.018);
  canvas.drawPath(
    Path()
      ..moveTo(checkStart.dx, checkStart.dy)
      ..lineTo(checkMid.dx, checkMid.dy)
      ..lineTo(checkEnd.dx, checkEnd.dy),
    Paint()
      ..color = painter.accentInk
      ..style = PaintingStyle.stroke
      ..strokeWidth = math.max(1.2, 0.014 * k)
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round,
  );

  for (final (nodeCentre, radius, cardinal, accentNode, awake, fade)
      in nodes) {
    final envelope = t == null ? 1.0 : 0.45 + 0.55 * awake;
    final fill = accentNode
        ? Color.lerp(painter.paper, painter.accent, accentStrength)!
        : painter.paper;
    canvas.drawCircle(
      at(nodeCentre),
      radius * k,
      Paint()..color = fill.withValues(alpha: fill.a * envelope),
    );
    final rim = accentNode
        ? Color.lerp(painter.muted, painter.accent, accentStrength)!
        : cardinal
            ? painter.ink
            : painter.muted;
    canvas.drawCircle(
      at(nodeCentre),
      radius * k,
      Paint()
        ..color = rim.withValues(alpha: rim.a * 0.85 * envelope)
        ..style = PaintingStyle.stroke
        ..strokeWidth = math.max(1.0, 0.009 * k),
    );
    final dot = accentNode
        ? Color.lerp(painter.muted, painter.accentInk, accentStrength)!
        : cardinal
            ? painter.ink
            : Color.lerp(painter.muted, painter.ink, t == null ? 0.0 : awake)!;
    canvas.drawCircle(
      at(nodeCentre),
      (cardinal ? 0.0135 : 0.0085) *
          k *
          (t == null ? 1.0 : fade * 0.3 + 0.7),
      Paint()..color = dot.withValues(alpha: dot.a * envelope),
    );
  }
}
