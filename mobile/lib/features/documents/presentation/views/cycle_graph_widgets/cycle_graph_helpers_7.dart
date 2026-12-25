part of '../cycle_graph.dart';

Offset _branchLabelAt(Offset from, Offset to) {
  final x1 = from.dx + _nodeW;
  final y1 = from.dy + _nodeH / 2;
  final x2 = to.dx;
  final y2 = to.dy + _nodeH / 2;
  if (x2 >= x1 - 8) return Offset((x1 + x2) / 2, (y1 + y2) / 2);
  final sag = math.max(from.dy, to.dy) + _nodeH + 48;
  return Offset((from.dx + to.dx) / 2 + _nodeW / 2, sag - 8);
}
