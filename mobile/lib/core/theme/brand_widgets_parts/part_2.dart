part of '../brand_widgets.dart';

class _FlowMarkPainter extends CustomPainter {
  const _FlowMarkPainter({
    required this.phase,
    required this.ink,
    required this.muted,
    required this.line,
    required this.accent,
    required this.accentInk,
    required this.paper,
  });

  final double? phase;
  final Color ink;
  final Color muted;
  final Color line;
  final Color accent;
  final Color accentInk;

  /// The surface role: the paper's fill and the nodes' glass fill. Transparent
  /// on an inverse surface, where outlines and dots carry the mark alone.
  final Color paper;

  static const _docLeft = 0.38;
  static const _docRight = 0.62;
  static const _docTop = 0.325;
  static const _docBottom = 0.675;
  static const _fold = 0.065;
  static const _docRadius = 0.018;
  static const _outerRing = 0.42;
  static const _innerRing = 0.355;
  static const _cardinalRadius = 0.037;
  static const _diagonalRadius = 0.023;
  static const _checkCentre = Offset(0.5, 0.64);
  static const _checkRadius = 0.047;

  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width;
    Offset at(Offset o) => Offset(o.dx * k, o.dy * k);
    const centre = Offset(0.5, 0.5);
    final t = phase;

    // The ring orbits a quarter turn per loop; the paper holds still.
    final angle = t == null ? 0.0 : (math.pi / 2) * t;
    Offset orbit(Offset o) {
      final d = o - centre;
      final c = math.cos(angle);
      final s = math.sin(angle);
      return centre + Offset(d.dx * c - d.dy * s, d.dx * s + d.dy * c);
    }

    double ease(double v) => v * v * (3 - 2 * v);

    // The two orbit rings, under everything: outer faint and solid, inner
    // dashed in accent and turning with the stages while loading.
    canvas.drawCircle(
      at(centre),
      _outerRing * k,
      Paint()
        ..color = line.withValues(alpha: line.a * 0.7)
        ..style = PaintingStyle.stroke
        ..strokeWidth = math.max(1.0, 0.0065 * k),
    );
    final dashPaint = Paint()
      ..color = accent.withValues(alpha: accent.a * 0.75)
      ..style = PaintingStyle.stroke
      ..strokeWidth = math.max(1.0, 0.007 * k)
      ..strokeCap = StrokeCap.round;
    const dashes = 36;
    for (var i = 0; i < dashes; i++) {
      canvas.drawArc(
        Rect.fromCircle(center: at(centre), radius: _innerRing * k),
        angle + i * 2 * math.pi / dashes,
        2 * math.pi / dashes * 0.55,
        false,
        dashPaint,
      );
    }

    // Stages clockwise from the top on the outer ring: cardinals and
    // diagonals alternating, the top-end diagonal (index 1) the accent node.
    const diagonal = _outerRing / math.sqrt2;
    final stages = <(Offset, double, bool)>[
      (const Offset(0.5, 0.5 - _outerRing), _cardinalRadius, true),
      (const Offset(0.5 + diagonal, 0.5 - diagonal), _diagonalRadius, false),
      (const Offset(0.5 + _outerRing, 0.5), _cardinalRadius, true),
      (const Offset(0.5 + diagonal, 0.5 + diagonal), _diagonalRadius, false),
      (const Offset(0.5, 0.5 + _outerRing), _cardinalRadius, true),
      (const Offset(0.5 - diagonal, 0.5 + diagonal), _diagonalRadius, false),
      (const Offset(0.5 - _outerRing, 0.5), _cardinalRadius, true),
      (const Offset(0.5 - diagonal, 0.5 - diagonal), _diagonalRadius, false),
    ];

    // Where a stage's spoke meets the paper's edge.
    Offset edgePoint(Offset nodeCentre) {
      final direction = nodeCentre - centre;
      final unit = direction / direction.distance;
      final edge = math.min(
        (_docRight - 0.5) / unit.dx.abs().clamp(0.001, 1.0),
        (_docBottom - 0.5) / unit.dy.abs().clamp(0.001, 1.0),
      );
      return centre + unit * edge;
    }

    // The accent diagonal breathes out as the loop closes and back in as it
    // opens, so its quarter-turn jump never shows.
    final accentStrength = t == null
        ? 1.0
        : ease((t / 0.06).clamp(0.0, 1.0)) *
            (t < 0.86 ? 1.0 : 1 - ease(((t - 0.86) / 0.08).clamp(0.0, 1.0)));

    // Spokes and pulses first (the paper covers their inner ends); the nodes
    // themselves are collected and drawn over the paper.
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
            ..color = line.withValues(alpha: line.a * 0.75)
            ..strokeWidth = math.max(1.0, 0.0055 * k),
        );
        nodes.add((nodeCentre, radius, cardinal, i == 1, 1.0, 1.0));
        continue;
      }

      // This stage's turn: it starts every eighth of the loop, its spoke
      // draws and its pulse travels over the first tenth, then it holds
      // awake until the whole ring fades back to muted at the loop's end.
      final start = i * (400 / 3600);
      final drawn = ease(((t - start) / 0.10).clamp(0.0, 1.0));
      final fade = t < 0.86 ? 1.0 : 1 - ease(((t - 0.86) / 0.08).clamp(0.0, 1.0));
      final awake = drawn * fade;
      if (drawn > 0) {
        canvas.drawLine(
          at(spokeStart),
          at(Offset.lerp(spokeStart, edge, drawn)!),
          Paint()
            ..color = line.withValues(alpha: line.a * 0.7 * fade)
            ..strokeWidth = math.max(1.0, 0.0055 * k),
        );
      }
      final pop = 1 + 0.18 * math.sin(math.pi * drawn) * fade;
      final scale = (0.82 + 0.18 * awake) * pop;
      nodes.add((nodeCentre, radius * scale, cardinal, i == 1, awake, fade));
      // The accent pulse rides the drawing spoke from the stage to the paper.
      if (drawn > 0 && drawn < 1) {
        canvas.drawCircle(
          at(Offset.lerp(nodeCentre, edge, drawn)!),
          0.012 * k,
          Paint()..color = accent.withValues(alpha: math.sin(math.pi * drawn)),
        );
      }
    }

    // The paper: surface fill, ink outline, accent folded corner.
    final doc = Path()
      ..moveTo((_docLeft + _docRadius) * k, _docTop * k)
      ..lineTo((_docRight - _fold) * k, _docTop * k)
      ..lineTo(_docRight * k, (_docTop + _fold) * k)
      ..lineTo(_docRight * k, (_docBottom - _docRadius) * k)
      ..quadraticBezierTo(
        _docRight * k,
        _docBottom * k,
        (_docRight - _docRadius) * k,
        _docBottom * k,
      )
      ..lineTo((_docLeft + _docRadius) * k, _docBottom * k)
      ..quadraticBezierTo(
        _docLeft * k,
        _docBottom * k,
        _docLeft * k,
        (_docBottom - _docRadius) * k,
      )
      ..lineTo(_docLeft * k, (_docTop + _docRadius) * k)
      ..quadraticBezierTo(
        _docLeft * k,
        _docTop * k,
        (_docLeft + _docRadius) * k,
        _docTop * k,
      )
      ..close();
    canvas.drawPath(doc, Paint()..color = paper);
    canvas.drawPath(
      Path()
        ..moveTo((_docRight - _fold) * k, _docTop * k)
        ..lineTo((_docRight - _fold) * k, (_docTop + _fold) * k)
        ..lineTo(_docRight * k, (_docTop + _fold) * k)
        ..close(),
      Paint()..color = accent,
    );
    canvas.drawPath(
      doc,
      Paint()
        ..color = ink.withValues(alpha: ink.a * 0.88)
        ..style = PaintingStyle.stroke
        ..strokeWidth = math.max(1.1, 0.013 * k)
        ..strokeJoin = StrokeJoin.round,
    );
    canvas.drawPath(
      Path()
        ..moveTo((_docRight - _fold) * k, _docTop * k)
        ..lineTo((_docRight - _fold) * k, (_docTop + _fold) * k)
        ..lineTo(_docRight * k, (_docTop + _fold) * k),
      Paint()
        ..color = ink.withValues(alpha: ink.a * 0.4)
        ..style = PaintingStyle.stroke
        ..strokeWidth = math.max(1.0, 0.008 * k)
        ..strokeJoin = StrokeJoin.round,
    );

    // Three muted lines of writing on the paper.
    final linePaint = Paint()
      ..color = muted.withValues(alpha: muted.a * 0.9)
      ..strokeWidth = math.max(1.1, 0.014 * k)
      ..strokeCap = StrokeCap.round;
    for (final (y, endX) in [(0.425, 0.565), (0.475, 0.565), (0.525, 0.53)]) {
      canvas.drawLine(at(Offset(0.435, y)), at(Offset(endX, y)), linePaint);
    }

    // The accent check badge at the paper's foot: still in the logo, pulsing
    // with an expanding ring while loading, four beats to the loop as each
    // pair of pulses lands.
    var badgeScale = 1.0;
    if (t != null) {
      final beat = (math.sin(2 * math.pi * 4 * t - math.pi / 2) + 1) / 2;
      badgeScale = 1 + 0.12 * beat;
      final ringPhase = (t * 4) % 1;
      canvas.drawCircle(
        at(_checkCentre),
        _checkRadius * (0.7 + 1.0 * ringPhase) * k,
        Paint()
          ..color = accent.withValues(alpha: 0.5 * (1 - ringPhase))
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.max(1.0, 0.008 * k),
      );
    }
    // A surface halo lifts the badge off the paper's bottom edge.
    canvas.drawCircle(
      at(_checkCentre),
      (_checkRadius * badgeScale + 0.007) * k,
      Paint()..color = paper,
    );
    canvas.drawCircle(
      at(_checkCentre),
      _checkRadius * badgeScale * k,
      Paint()..color = accent,
    );
    Offset checkPoint(double dx, double dy) =>
        at(_checkCentre + Offset(dx, dy) * badgeScale);
    final checkStart = checkPoint(-0.022, 0.0);
    final checkMid = checkPoint(-0.007, 0.016);
    final checkEnd = checkPoint(0.024, -0.018);
    canvas.drawPath(
      Path()
        ..moveTo(checkStart.dx, checkStart.dy)
        ..lineTo(checkMid.dx, checkMid.dy)
        ..lineTo(checkEnd.dx, checkEnd.dy),
      Paint()
        ..color = accentInk
        ..style = PaintingStyle.stroke
        ..strokeWidth = math.max(1.2, 0.014 * k)
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );

    // The nodes over the rings: cardinals surface with an ink dot, diagonals
    // smaller with a muted dot, the one accent diagonal filled in accent.
    for (final (nodeCentre, radius, cardinal, accentNode, awake, fade)
        in nodes) {
      final envelope = t == null ? 1.0 : 0.45 + 0.55 * awake;
      final fill = accentNode
          ? Color.lerp(paper, accent, accentStrength)!
          : paper;
      canvas.drawCircle(
        at(nodeCentre),
        radius * k,
        Paint()..color = fill.withValues(alpha: fill.a * envelope),
      );
      final rim = accentNode
          ? Color.lerp(muted, accent, accentStrength)!
          : cardinal
              ? ink
              : muted;
      canvas.drawCircle(
        at(nodeCentre),
        radius * k,
        Paint()
          ..color = rim.withValues(alpha: rim.a * 0.85 * envelope)
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.max(1.0, 0.009 * k),
      );
      final dot = accentNode
          ? Color.lerp(muted, accentInk, accentStrength)!
          : cardinal
              ? ink
              : Color.lerp(muted, ink, t == null ? 0.0 : awake)!;
      canvas.drawCircle(
        at(nodeCentre),
        (cardinal ? 0.0135 : 0.0085) * k * (t == null ? 1.0 : fade * 0.3 + 0.7),
        Paint()..color = dot.withValues(alpha: dot.a * envelope),
      );
    }
  }

  @override
  bool shouldRepaint(covariant _FlowMarkPainter old) =>
      phase != old.phase ||
      ink != old.ink ||
      muted != old.muted ||
      line != old.line ||
      accent != old.accent ||
      accentInk != old.accentInk ||
      paper != old.paper;
}

/// Web "pageIn": fade and rise 10px over 320ms with the standard easing.
