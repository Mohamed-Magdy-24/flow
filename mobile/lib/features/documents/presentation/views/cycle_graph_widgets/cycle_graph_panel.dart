import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_board.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_legend_swatch.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/paper_progress_blocker.dart';

/// The live graph as a card of the document screen, with its legend
/// under it. The nodes and wires are exactly as drawn in the editor —
/// true and false sides included — with this paper's place on them.
class CycleGraphPanel extends StatelessWidget {
  const CycleGraphPanel({
    super.key,
    required this.board,
    required this.progress,
    required this.t,
  });

  final CycleGraphBoardDto board;
  final PaperProgressDto progress;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    if (board.graph.nodes.length < 2) return const SizedBox.shrink();
    final current = board.graph.currentNode;
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s4),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CardTitle(t('flow.cycleTitle'), icon: LucideIcons.workflow),
            PaperProgressBlocker(dto: progress, t: t),
            if (current != null)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s2),
                child: Text(
                  '${t('flow.graphCurrent')}: ${current.labelFor(t)}',
                  style: flowText(
                    Tk.tSm,
                    w: FontWeight.w600,
                    color: Palette.accentStrong,
                  ),
                ),
              ),
            CycleGraphBoard(dto: board, t: t, height: 340, expandable: true),
            const SizedBox(height: Tk.s3),
            Wrap(
              spacing: Tk.s4,
              runSpacing: Tk.s1,
              children: [
                CycleLegendSwatch(
                  state: CycleNodeState.completed,
                  label: t('flow.graphCompleted'),
                ),
                CycleLegendSwatch(
                  state: CycleNodeState.current,
                  label: t('flow.graphCurrent'),
                ),
                CycleLegendSwatch(
                  state: CycleNodeState.upcoming,
                  label: t('flow.graphUpcoming'),
                ),
                CycleLegendSwatch(
                  state: CycleNodeState.notTaken,
                  label: t('flow.graphNotTaken'),
                ),
              ],
            ),
            const SizedBox(height: Tk.s1),
            Text(
              t('flow.graphHint'),
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
          ],
        ),
      ),
    );
  }
}
