part of '../cycle_graph.dart';

class _WirePainter extends CustomPainter {
  const _WirePainter({
    required this.graph,
    required this.byId,
    required this.phase,
  });
  final CycleGraphData graph;
  final Map<String, Offset> byId;
  final double phase;

  @override
  void paint(Canvas canvas, Size size) => _paintImpl(canvas, size);

  @override
  bool shouldRepaint(_WirePainter old) =>
      old.graph != graph || old.phase != phase;
}
