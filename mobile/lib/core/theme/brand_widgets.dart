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
            node: Palette.subtle,
            line: Palette.borderStrong,
            accent: Palette.accent,
            paper: Palette.surface,
          ),
        ),
          );
        },
      );
}

/// The loading state of the whole app: the Flow mark, animated.
///
/// The stages orbit the document a quarter turn per loop while each one, in
/// turn clockwise from the top, sends an accent pulse down a line that draws
/// itself to the document and wakes from muted to ink as the pulse lands; the
/// accent heart pulses at the centre. The quarter turn maps the ring onto
/// itself, so the loop is seamless. One loop is [loopDuration], the same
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
              node: widget.ink == null
                  ? Palette.subtle
                  : ink.withValues(alpha: 0.55),
              line: widget.ink == null
                  ? Palette.borderStrong
                  : ink.withValues(alpha: 0.35),
              accent: widget.accent ?? Palette.accent,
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
    required this.paper,
  });

  final double? phase;
  final Color ink;
  final Color node;
  final Color line;
  final Color accent;
  final Color paper;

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
    Offset at(Offset o) => Offset(o.dx * k, o.dy * k);
    const centre = Offset(0.5, 0.5);
    final t = phase;

    // The ring orbits a quarter turn per loop; the document holds still.
    final angle = t == null ? 0.0 : (math.pi / 2) * t;
    Offset orbit(Offset o) {
      final d = o - centre;
      final c = math.cos(angle);
      final s = math.sin(angle);
      return centre + Offset(d.dx * c - d.dy * s, d.dx * s + d.dy * c);
    }

    // Stages clockwise from the top: cardinals and diagonals alternating.
    final stages = <(Offset, double, bool)>[
      (const Offset(0.5, 0.5 - _cardinalDistance), _cardinalRadius, true),
      (
        const Offset(0.5 + _diagonalOffset, 0.5 - _diagonalOffset),
        _diagonalRadius,
        false
      ),
      (const Offset(0.5 + _cardinalDistance, 0.5), _cardinalRadius, true),
      (
        const Offset(0.5 + _diagonalOffset, 0.5 + _diagonalOffset),
        _diagonalRadius,
        false
      ),
      (const Offset(0.5, 0.5 + _cardinalDistance), _cardinalRadius, true),
      (
        const Offset(0.5 - _diagonalOffset, 0.5 + _diagonalOffset),
        _diagonalRadius,
        false
      ),
      (const Offset(0.5 - _cardinalDistance, 0.5), _cardinalRadius, true),
      (
        const Offset(0.5 - _diagonalOffset, 0.5 - _diagonalOffset),
        _diagonalRadius,
        false
      ),
    ];

    // Where a stage's line meets the document's edge.
    Offset edgePoint(Offset nodeCentre) {
      final direction = nodeCentre - centre;
      final unit = direction / direction.distance;
      final edge = math.min(
        (_docRight - 0.5) / unit.dx.abs().clamp(0.001, 1.0),
        (_docBottom - 0.5) / unit.dy.abs().clamp(0.001, 1.0),
      );
      return centre + unit * edge;
    }

    double ease(double v) => v * v * (3 - 2 * v);

    for (var i = 0; i < stages.length; i++) {
      final (base, radius, cardinal) = stages[i];
      final nodeCentre = orbit(base);
      final edge = edgePoint(nodeCentre);
      final direction = nodeCentre - centre;
      final unit = direction / direction.distance;
      final lineStart = nodeCentre - unit * (radius + 0.012);

      if (t == null) {
        // The still logo: every line drawn, cardinals ink, diagonals muted.
        canvas.drawLine(
          at(lineStart),
          at(edge),
          Paint()
            ..color = line
            ..strokeWidth = math.max(1.0, 0.006 * k),
        );
        canvas.drawCircle(
          at(nodeCentre),
          radius * k,
          Paint()..color = cardinal ? ink : node,
        );
        continue;
      }

      // This stage's turn: it starts every eighth of the loop, its line draws
      // and its pulse travels over the first tenth, then it holds awake until
      // the whole ring fades back to muted at the loop's end.
      final start = i * (400 / 3600);
      final drawn = ease(((t - start) / 0.10).clamp(0.0, 1.0));
      final fade = t < 0.86 ? 1.0 : 1 - ease(((t - 0.86) / 0.08).clamp(0.0, 1.0));
      final awake = drawn * fade;
      if (drawn > 0) {
        canvas.drawLine(
          at(lineStart),
          at(Offset.lerp(lineStart, edge, drawn)!),
          Paint()
            ..color = line.withValues(alpha: line.a * fade)
            ..strokeWidth = math.max(1.0, 0.006 * k),
        );
      }
      final pop = 1 + 0.18 * math.sin(math.pi * drawn) * fade;
      final scale = (0.82 + 0.18 * awake) * pop;
      canvas.drawCircle(
        at(nodeCentre),
        radius * scale * k,
        Paint()
          ..color = Color.lerp(node, ink, awake)!
              .withValues(alpha: 0.45 + 0.55 * awake),
      );
      // The accent pulse rides the drawing line from the stage to the paper.
      if (drawn > 0 && drawn < 1) {
        canvas.drawCircle(
          at(Offset.lerp(nodeCentre, edge, drawn)!),
          0.012 * k,
          Paint()..color = accent.withValues(alpha: math.sin(math.pi * drawn)),
        );
      }
    }

    // The document: filled, outlined, folded corner at the top end side.
    final doc = Path()
      ..moveTo(_docLeft * k, _docTop * k)
      ..lineTo((_docRight - _fold) * k, _docTop * k)
      ..lineTo(_docRight * k, (_docTop + _fold) * k)
      ..lineTo(_docRight * k, _docBottom * k)
      ..lineTo(_docLeft * k, _docBottom * k)
      ..close();
    canvas.drawPath(doc, Paint()..color = paper);
    final docPaint = Paint()
      ..color = ink
      ..style = PaintingStyle.stroke
      ..strokeWidth = math.max(1.2, 0.016 * k)
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(doc, docPaint);
    canvas.drawPath(
      Path()
        ..moveTo((_docRight - _fold) * k, _docTop * k)
        ..lineTo((_docRight - _fold) * k, (_docTop + _fold) * k)
        ..lineTo(_docRight * k, (_docTop + _fold) * k),
      docPaint,
    );

    // The accent heart: still in the logo, pulsing with an expanding ring
    // while loading, four beats to the loop as each pair of pulses lands.
    if (t == null) {
      canvas.drawCircle(at(centre), _heartRadius * k, Paint()..color = accent);
    } else {
      final beat = (math.sin(2 * math.pi * 4 * t - math.pi / 2) + 1) / 2;
      canvas.drawCircle(
        at(centre),
        _heartRadius * (1 + 0.22 * beat) * k,
        Paint()..color = accent,
      );
      final ringPhase = (t * 4) % 1;
      canvas.drawCircle(
        at(centre),
        _heartRadius * (0.6 + 1.1 * ringPhase) * k,
        Paint()
          ..color = accent.withValues(alpha: 0.55 * (1 - ringPhase))
          ..style = PaintingStyle.stroke
          ..strokeWidth = math.max(1.0, 0.008 * k),
      );
    }
  }

  @override
  bool shouldRepaint(covariant _FlowMarkPainter old) =>
      phase != old.phase ||
      ink != old.ink ||
      node != old.node ||
      line != old.line ||
      accent != old.accent ||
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
