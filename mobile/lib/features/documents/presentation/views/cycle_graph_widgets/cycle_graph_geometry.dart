import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// The drawn size of one cycle node and the board's padding.
const double cycleNodeWidth = 224;
const double cycleNodeHeight = 92;
const double cycleBoardPadding = 28;

Offset cycleBranchLabelAt(Offset from, Offset to) {
  final x1 = from.dx + cycleNodeWidth;
  final y1 = from.dy + cycleNodeHeight / 2;
  final x2 = to.dx;
  final y2 = to.dy + cycleNodeHeight / 2;
  if (x2 >= x1 - 8) return Offset((x1 + x2) / 2, (y1 + y2) / 2);
  final sag = math.max(from.dy, to.dy) + cycleNodeHeight + 48;
  return Offset((from.dx + to.dx) / 2 + cycleNodeWidth / 2, sag - 8);
}

/// One node placed on the board.
class CyclePlacedNode {
  const CyclePlacedNode({required this.index, required this.at});

  /// Index into the board DTO's nodes.
  final int index;
  final Offset at;
}

/// The board's placed nodes and its drawn size, from the canvas
/// positions the server sent.
class CycleBoardLayout {
  const CycleBoardLayout({
    required this.placed,
    required this.width,
    required this.height,
  });

  factory CycleBoardLayout.of(List<Offset> positions) {
    final minX = positions.map((p) => p.dx).reduce(math.min);
    final minY = positions.map((p) => p.dy).reduce(math.min);
    final placed = [
      for (var i = 0; i < positions.length; i++)
        CyclePlacedNode(
          index: i,
          at: Offset(
            positions[i].dx - minX + cycleBoardPadding,
            positions[i].dy - minY + cycleBoardPadding,
          ),
        ),
    ];
    final width =
        placed.map((p) => p.at.dx + cycleNodeWidth).reduce(math.max) +
        cycleBoardPadding;
    final height =
        placed.map((p) => p.at.dy + cycleNodeHeight).reduce(math.max) +
        cycleBoardPadding;
    return CycleBoardLayout(placed: placed, width: width, height: height);
  }

  final List<CyclePlacedNode> placed;
  final double width;
  final double height;
}
