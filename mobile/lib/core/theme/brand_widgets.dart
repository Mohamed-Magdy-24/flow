import 'dart:async';
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// The Flow mark: a document with a folded corner at the centre, eight nodes
/// around it (four large cardinal nodes, four smaller diagonal ones) joined to
/// the document by hairlines, and an accent dot at the document's heart.
///
/// One painter draws the mark everywhere it appears, so the logo, the app
/// icon geometry and the loading animation can never drift apart:
/// [FlowLogo] is the still mark, [FlowLoading] is the same mark breathing.
/// Colours always come from [Palette] roles, never literals, so the mark
/// follows the account's appearance (paper, nightshift, cream) and accent.
class FlowLogo extends StatelessWidget {
  const FlowLogo({super.key, this.size = 56});
  final double size;

  @override
  Widget build(BuildContext context) {
    // Never wider than the screen holding it (short landscape, split view).
    final capped = math.min(size, MediaQuery.sizeOf(context).shortestSide * 0.4);
    return SizedBox(
        width: capped,
        height: capped,
        child: CustomPaint(
          painter: _FlowMarkPainter(
            phase: null,
            ink: Palette.text,
            node: Palette.subtle,
            line: Palette.borderStrong,
            accent: Palette.accent,
          ),
        ),
      );
  }
}

/// The loading state of the whole app: the Flow mark, animated.
///
/// The cardinal and diagonal nodes pulse against each other, the accent heart
/// fills and empties into a ring, and one cardinal node at a time warms to
/// the accent as the pulse travels clockwise. One loop is [Tk.dShimmer]
/// (1600ms), the motion token the web loading plate already uses.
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

  @override
  State<FlowLoading> createState() => _FlowLoadingState();
}

class _FlowLoadingState extends State<FlowLoading>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: Tk.dShimmer,
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ink = widget.ink ?? Palette.text;
    // One size language with web (96 screen / 64 plate), capped by the screen.
    final capped = math.min(widget.size, MediaQuery.sizeOf(context).shortestSide * 0.4);
    final mark = RepaintBoundary(
      child: SizedBox(
        width: capped,
        height: capped,
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) => CustomPaint(
            painter: _FlowMarkPainter(
              phase: _controller.value,
              ink: ink,
              node: widget.ink == null
                  ? Palette.subtle
                  : ink.withValues(alpha: 0.55),
              line: widget.ink == null
                  ? Palette.borderStrong
                  : ink.withValues(alpha: 0.35),
              accent: widget.accent ?? Palette.accent,
            ),
          ),
        ),
      ),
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
/// Geometry, measured from the reference animation: the document spans
/// x 0.365-0.635, y 0.32-0.68 with a 0.07 folded corner; cardinal nodes sit
/// 0.335 from the centre at radius 0.031, diagonal nodes 0.288 along each
/// axis at radius 0.019. A null [phase] is the still logo; a phase in
/// [0, 1) is one loading loop.
class _FlowMarkPainter extends CustomPainter {
  const _FlowMarkPainter({
    required this.phase,
    required this.ink,
    required this.node,
    required this.line,
    required this.accent,
  });

  final double? phase;
  final Color ink;
  final Color node;
  final Color line;
  final Color accent;

  static const _docLeft = 0.365;
  static const _docRight = 0.635;
  static const _docTop = 0.32;
  static const _docBottom = 0.68;
  static const _fold = 0.07;
  static const _cardinalDistance = 0.335;
  static const _cardinalRadius = 0.031;
  static const _diagonalOffset = 0.288;
  static const _diagonalRadius = 0.019;
  static const _heartRadius = 0.027;

  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width;
    Offset at(double x, double y) => Offset(x * k, y * k);
    const centre = Offset(0.5, 0.5);

    final t = phase;
    // One sine drives the whole loop: cardinals and diagonals breathe
    // against each other, and the heart fills as the cardinals swell.
    final wave = t == null ? 0.0 : math.sin(2 * math.pi * t);
    final cardinalScale = 1 + 0.45 * wave;
    final diagonalScale = 1 - 0.45 * wave;

    final linePaint = Paint()
      ..color = line
      ..strokeWidth = math.max(1.0, 0.006 * k);
    final nodePaint = Paint()..color = node;

    // Hairlines first, so the document and nodes sit on top of them. Each
    // line runs from the document's edge to just short of its node.
    void spoke(Offset nodeCentre, double radius) {
      final direction = nodeCentre - centre;
      final unit = direction / direction.distance;
      final edge = math.min(
        (_docRight - 0.5) / unit.dx.abs().clamp(0.001, 1.0),
        (_docBottom - 0.5) / unit.dy.abs().clamp(0.001, 1.0),
      );
      canvas.drawLine(
        at(centre.dx + unit.dx * edge, centre.dy + unit.dy * edge),
        at(
          nodeCentre.dx - unit.dx * (radius + 0.012),
          nodeCentre.dy - unit.dy * (radius + 0.012),
        ),
        linePaint,
      );
    }

    final cardinals = <Offset>[
      const Offset(0.5, 0.5 - _cardinalDistance),
      const Offset(0.5 + _cardinalDistance, 0.5),
      const Offset(0.5, 0.5 + _cardinalDistance),
      const Offset(0.5 - _cardinalDistance, 0.5),
    ];
    final diagonals = <Offset>[
      const Offset(0.5 - _diagonalOffset, 0.5 - _diagonalOffset),
      const Offset(0.5 + _diagonalOffset, 0.5 - _diagonalOffset),
      const Offset(0.5 + _diagonalOffset, 0.5 + _diagonalOffset),
      const Offset(0.5 - _diagonalOffset, 0.5 + _diagonalOffset),
    ];
    for (final c in cardinals) {
      spoke(c, _cardinalRadius * cardinalScale);
    }
    for (final d in diagonals) {
      spoke(d, _diagonalRadius * diagonalScale);
    }

    // The document: outline with the top corner folded down.
    final docPaint = Paint()
      ..color = ink
      ..style = PaintingStyle.stroke
      ..strokeWidth = math.max(1.2, 0.016 * k)
      ..strokeJoin = StrokeJoin.round;
    final doc = Path()
      ..moveTo(_docLeft * k, _docTop * k)
      ..lineTo((_docRight - _fold) * k, _docTop * k)
      ..lineTo(_docRight * k, (_docTop + _fold) * k)
      ..lineTo(_docRight * k, _docBottom * k)
      ..lineTo(_docLeft * k, _docBottom * k)
      ..close()
      ..moveTo((_docRight - _fold) * k, _docTop * k)
      ..lineTo((_docRight - _fold) * k, (_docTop + _fold) * k)
      ..lineTo(_docRight * k, (_docTop + _fold) * k);
    canvas.drawPath(doc, docPaint);

    // Diagonal nodes, then cardinals. While loading, one cardinal at a time
    // warms to the accent as the pulse travels clockwise (top, right,
    // bottom, left), peaking halfway through its quarter of the loop.
    for (final d in diagonals) {
      canvas.drawCircle(at(d.dx, d.dy), _diagonalRadius * diagonalScale * k, nodePaint);
    }
    for (var i = 0; i < cardinals.length; i++) {
      var colour = ink;
      if (t != null) {
        final local = (t * 4) - i;
        if (local >= 0 && local < 1) {
          colour = Color.lerp(ink, accent, math.sin(math.pi * local))!;
        }
      }
      canvas.drawCircle(
        at(cardinals[i].dx, cardinals[i].dy),
        _cardinalRadius * cardinalScale * k,
        Paint()..color = colour,
      );
    }

    // The heart: a filled accent dot that empties into an expanding ring and
    // refills, in step with the cardinal swell. Still in the logo.
    if (t == null) {
      canvas.drawCircle(at(0.5, 0.5), _heartRadius * k, Paint()..color = accent);
    } else {
      final fill = (wave + 1) / 2;
      canvas.drawCircle(
        at(0.5, 0.5),
        _heartRadius * (0.75 + 0.45 * fill) * k,
        Paint()..color = accent.withValues(alpha: 0.35 + 0.65 * fill),
      );
      if (fill < 1) {
        canvas.drawCircle(
          at(0.5, 0.5),
          _heartRadius * (1.6 - 0.6 * fill) * k,
          Paint()
            ..color = accent.withValues(alpha: (1 - fill) * 0.8)
            ..style = PaintingStyle.stroke
            ..strokeWidth = math.max(1.0, 0.008 * k),
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _FlowMarkPainter old) =>
      phase != old.phase ||
      ink != old.ink ||
      node != old.node ||
      line != old.line ||
      accent != old.accent;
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
