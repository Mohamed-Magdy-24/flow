import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_branch_chip.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_geometry.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_node_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_wire_painter.dart';

/// The drawn canvas itself: wires under branch labels under nodes,
/// at the pulse phase the board hands it.
class CycleBoardCanvas extends StatelessWidget {
  const CycleBoardCanvas({
    super.key,
    required this.dto,
    required this.layout,
    required this.pulse,
    required this.t,
  });

  final CycleGraphBoardDto dto;
  final CycleBoardLayout layout;
  final double pulse;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final byId = {
      for (final placed in layout.placed)
        dto.nodes[placed.index].node.id: placed.at,
    };
    return SizedBox(
      width: layout.width,
      height: layout.height,
      child: Stack(
        children: [
          Positioned.fill(
            child: CustomPaint(
              painter: CycleWirePainter(
                graph: dto.graph,
                byId: byId,
                phase: pulse,
              ),
            ),
          ),
          for (final edge in dto.graph.edges)
            if (edge.branch != null &&
                byId[edge.from] != null &&
                byId[edge.to] != null)
              Positioned(
                left:
                    cycleBranchLabelAt(byId[edge.from]!, byId[edge.to]!).dx -
                    52,
                top:
                    cycleBranchLabelAt(byId[edge.from]!, byId[edge.to]!).dy -
                    11,
                width: 104,
                child: Center(
                  child: CycleBranchChip(edge: edge, t: t),
                ),
              ),
          for (final placed in layout.placed)
            Positioned(
              left: placed.at.dx,
              top: placed.at.dy,
              width: cycleNodeWidth,
              height: cycleNodeHeight,
              child: CycleNodeCard(
                dto: dto.nodes[placed.index],
                pulse: pulse,
                t: t,
              ),
            ),
        ],
      ),
    );
  }
}
