part of '../cycle_graph.dart';

/// The live graph as a section of the document screen, with its legend under it.
class CycleGraphSection extends StatelessWidget {
  const CycleGraphSection({super.key, required this.doc, required this.t});
  final PayloadDto doc;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final graph = graphForDocument(doc);
    if (graph.nodes.length < 2) return const SizedBox.shrink();
    final current = graph.nodes
        .where((n) => n.state == CycleNodeState.current)
        .firstOrNull;
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s4),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CardTitle(t('flow.cycleTitle'), icon: LucideIcons.workflow),
            if (current != null)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s2),
                child: Text(
                  '${t('flow.graphCurrent')}: ${_labelOf(current, t)}',
                  style: flowText(
                    Tk.tSm,
                    w: FontWeight.w600,
                    color: Palette.accentStrong,
                  ),
                ),
              ),
            _GraphBoard(
              doc: doc,
              graph: graph,
              t: t,
              height: 340,
              expandable: true,
            ),
            const SizedBox(height: Tk.s3),
            Wrap(
              spacing: Tk.s4,
              runSpacing: Tk.s1,
              children: [
                _LegendSwatch(
                  state: CycleNodeState.completed,
                  label: t('flow.graphCompleted'),
                ),
                _LegendSwatch(
                  state: CycleNodeState.current,
                  label: t('flow.graphCurrent'),
                ),
                _LegendSwatch(
                  state: CycleNodeState.upcoming,
                  label: t('flow.graphUpcoming'),
                ),
                _LegendSwatch(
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
