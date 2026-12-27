import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/flow_mark_paint.dart';

/// Draws the mark in a unit square, scaled to the paint size.
///
/// Geometry: the paper spans x 0.38-0.62, y 0.325-0.675 with a 0.065 accent
/// folded corner, three muted lines and the check badge centred at
/// (0.5, 0.64); the faint solid outer ring (radius 0.42) carries all eight
/// nodes — cardinals radius 0.037, diagonals 0.023, the top-end diagonal in
/// accent — and the dashed accent inner ring sits at radius 0.355. A null
/// [phase] is the still logo; a phase in [0, 1) is one loading loop.
class FlowMarkPainter extends CustomPainter {
  const FlowMarkPainter({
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
  final Color paper;

  static const docLeft = 0.38;
  static const docRight = 0.62;
  static const docTop = 0.325;
  static const docBottom = 0.675;
  static const fold = 0.065;
  static const docRadius = 0.018;
  static const outerRing = 0.42;
  static const innerRing = 0.355;
  static const cardinalRadius = 0.037;
  static const diagonalRadius = 0.023;
  static const checkCentre = Offset(0.5, 0.64);
  static const checkRadius = 0.047;

  @override
  void paint(Canvas canvas, Size size) => paintFlowMark(canvas, size, this);

  @override
  bool shouldRepaint(covariant FlowMarkPainter old) =>
      phase != old.phase ||
      ink != old.ink ||
      muted != old.muted ||
      line != old.line ||
      accent != old.accent ||
      accentInk != old.accentInk ||
      paper != old.paper;
}
