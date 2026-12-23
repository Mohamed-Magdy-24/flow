import 'dart:async';
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// The Flow mark (Aurora Glass): a paper at the centre — surface fill, an
/// accent folded corner, three muted lines and an accent check badge at its
/// foot — inside two orbit rings (a faint solid outer ring and a dashed
/// accent inner ring) carrying eight nodes joined to the paper by faint
/// spokes: four larger cardinal nodes (surface with an ink dot), four smaller
/// diagonal ones, the top-end diagonal in accent.
///
/// One painter draws the mark everywhere it appears, so the logo, the app
/// icon geometry and the loading animation can never drift apart:
/// [FlowLogo] is the still mark, [FlowLoading] is the same mark orbiting.
/// Colours always come from [Palette] roles, never literals, so the mark
/// follows the account's appearance (paper, nightshift, cream) and accent.

/// The mark sized for the space holding it: the asked [size], never wider
/// than 40% of the screen's shortest side and never wider than its own
/// container (a narrow plate, button, dialog or split-view pane), so it
/// shrinks instead of overflowing or clipping at any phone/tablet size.
double _markSize(BuildContext context, double size, BoxConstraints box) {
  var capped = math.min(size, MediaQuery.sizeOf(context).shortestSide * 0.4);
  if (box.maxWidth.isFinite) capped = math.min(capped, box.maxWidth);
  if (box.maxHeight.isFinite) capped = math.min(capped, box.maxHeight);
  return math.max(0, capped);
}

/// Full-screen loading mark: grows with the screen (about 96 on a phone,
/// up to 144 on a tablet), shrinks on a foldable or in split view.
double flowScreenMarkSize(BuildContext context) =>
    (MediaQuery.sizeOf(context).shortestSide * 0.27).clamp(64.0, 144.0);

/// The still Flow mark (see the file header).
class FlowLogo extends StatelessWidget {
  const FlowLogo({super.key, this.size = 56});
  final double size;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, box) {
          final capped = _markSize(context, size, box);
          return SizedBox(
        width: capped,
        height: capped,
        child: CustomPaint(
          painter: _FlowMarkPainter(
            phase: null,
            ink: Palette.text,
            muted: Palette.muted,
            line: Palette.borderStrong,
            accent: Palette.accent,
            accentInk: Palette.accentInk,
            paper: Palette.surface,
          ),
        ),
          );
        },
      );
}

/// The loading state of the whole app: the Flow mark, animated.
///
/// The stages orbit the paper a quarter turn per loop (the dashed inner ring
/// turns with them) while each one, in turn clockwise from the top, sends an
/// accent pulse down a spoke that draws itself to the paper and wakes from
/// muted to ink as the pulse lands; the accent check badge pulses at the
/// paper's foot. The single accent diagonal fades out as the loop closes and
/// back in as it opens, so the loop still joins seamlessly. One loop is [loopDuration], the same
/// 3600ms the web loading plate uses.
///
/// Motion is always full, the same promise the rest of the app keeps: there is
/// no reduced-motion variant. The controller is created once, repeats while
/// the widget is mounted, and is disposed with it; painting is isolated in a
/// [RepaintBoundary] so a loading mark never repaints the screen behind it.
///
/// [ink] and [accent] exist for the one place the mark sits on an inverse
/// surface (a busy filled button); everywhere else the palette decides.
class FlowLoading extends StatefulWidget {
  const FlowLoading({
    super.key,
    this.size = 96,
    this.ink,
    this.accent,
    this.semanticsLabel,
  });

  final double size;
  final Color? ink;
  final Color? accent;

  /// Spoken by assistive technology while loading, e.g. the localized
  /// "Loading". Screens that already announce the state may omit it.
  final String? semanticsLabel;

  /// One full loading loop, matched to the web mark.
  static const loopDuration = Duration(milliseconds: 3600);

  @override
  State<FlowLoading> createState() => _FlowLoadingState();
}

class _FlowLoadingState extends State<FlowLoading>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: FlowLoading.loopDuration,
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ink = widget.ink ?? Palette.text;
    // One size language with web (96 screen / 64 plate), capped by the
    // screen and by the container holding it.
    final mark = LayoutBuilder(
      builder: (context, box) {
        final capped = _markSize(context, widget.size, box);
        return RepaintBoundary(
      child: SizedBox(
        width: capped,
        height: capped,
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) => CustomPaint(
            painter: _FlowMarkPainter(
              phase: _controller.value,
              ink: ink,
              muted: widget.ink == null
                  ? Palette.muted
                  : ink.withValues(alpha: 0.55),
              line: widget.ink == null
                  ? Palette.borderStrong
                  : ink.withValues(alpha: 0.35),
              accent: widget.accent ?? Palette.accent,
              // On an inverse surface the badge wears the caller's accent, so
              // its check takes the inverse ground to stay legible on it.
              accentInk: widget.accent == null
                  ? Palette.accentInk
                  : Palette.inverseBg,
              paper: widget.ink == null ? Palette.surface : Colors.transparent,
            ),
          ),
        ),
        ),
        );
      },
    );
    final label = widget.semanticsLabel;
    if (label == null) return mark;
    return Semantics(container: true, liveRegion: true, label: label, child: mark);
  }
}

/// Pull-to-refresh wearing the same mark instead of the platform spinner.
///
/// Wraps a scrollable [child]; pulling past the top edge grows the mark, and
/// releasing past the threshold runs [onRefresh] with the mark held at full
/// size until the future completes. Only the outermost scrollable counts
/// (`depth == 0`), so a nested list never triggers a refresh of the page.
class FlowRefreshIndicator extends StatefulWidget {
  const FlowRefreshIndicator({
    super.key,
    required this.onRefresh,
    required this.child,
  });

  final Future<void> Function() onRefresh;
  final Widget child;

  @override
  State<FlowRefreshIndicator> createState() => _FlowRefreshIndicatorState();
}

class _FlowRefreshIndicatorState extends State<FlowRefreshIndicator> {
  static const _threshold = 64.0;
  static const _markSize = 56.0;

  double _pull = 0;
  bool _refreshing = false;

  bool get _armed => _pull >= _threshold;

  void _setPull(double value) {
    final next = value.clamp(0.0, _threshold * 1.5);
    if (next != _pull) setState(() => _pull = next);
  }

  Future<void> _refresh() async {
    if (_refreshing) return;
    setState(() {
      _refreshing = true;
      _pull = _threshold;
    });
    try {
      await widget.onRefresh();
    } finally {
      if (mounted) {
        setState(() {
          _refreshing = false;
          _pull = 0;
        });
      }
    }
  }

  bool _onNotification(ScrollNotification notification) {
    if (notification.depth != 0 ||
        notification.metrics.axis != Axis.vertical) {
      return false;
    }
    if (_refreshing) return false;
    if (notification is OverscrollNotification && notification.overscroll < 0) {
      // Clamping physics (Android): each drag past the top edge reports here.
      _setPull(_pull - notification.overscroll);
    } else if (notification is ScrollUpdateNotification &&
        notification.metrics.pixels < 0) {
      // Bouncing physics (iOS): the offset itself goes negative.
      _setPull(-notification.metrics.pixels);
    } else if (notification is ScrollEndNotification) {
      if (_armed) {
        unawaited(_refresh());
      } else {
        _setPull(0);
      }
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final progress = (_pull / _threshold).clamp(0.0, 1.0);
    return NotificationListener<ScrollNotification>(
      onNotification: _onNotification,
      child: Stack(
        children: [
          widget.child,
          if (_pull > 0)
            Positioned(
              top: Tk.s2,
              left: 0,
              right: 0,
              child: IgnorePointer(
                child: Center(
                  child: Opacity(
                    opacity: progress,
                    child: FlowLoading(size: _markSize * (0.5 + 0.5 * progress)),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Draws the mark in a unit square, scaled to the paint size.
///
/// Geometry: the paper spans x 0.38-0.62, y 0.325-0.675 with a 0.065 accent
/// folded corner, three muted lines and the check badge centred at
/// (0.5, 0.64); the faint solid outer ring (radius 0.42) carries all eight
/// nodes — cardinals radius 0.037, diagonals 0.023, the top-end diagonal in
/// accent — and the dashed accent inner ring sits at radius 0.355. A null
/// [phase] is the still logo; a phase in [0, 1) is one loading loop.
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
class PageIn extends StatelessWidget {
  const PageIn({super.key, required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        // Motion is always full, the same promise the web's motion tokens keep.
        duration: Tk.dSlow,
        curve: Tk.ease,
        child: child,
        builder: (context, v, c) => Opacity(opacity: v, child: Transform.translate(offset: Offset(0, 10 * (1 - v)), child: c)),
      );
}
