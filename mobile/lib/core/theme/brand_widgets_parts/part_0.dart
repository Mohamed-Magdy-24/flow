part of '../brand_widgets.dart';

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
                  paper: widget.ink == null
                      ? Palette.surface
                      : Colors.transparent,
                ),
              ),
            ),
          ),
        );
      },
    );
    final label = widget.semanticsLabel;
    if (label == null) return mark;
    return Semantics(
      container: true,
      liveRegion: true,
      label: label,
      child: mark,
    );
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
