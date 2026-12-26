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
  void paint(Canvas canvas, Size size) =>
      _paintFlowMark(canvas, size, this);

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
