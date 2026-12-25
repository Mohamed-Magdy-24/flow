part of '../cycle_graph.dart';

class _BranchChip extends StatelessWidget {
  const _BranchChip({required this.edge, required this.t});
  final CycleGraphEdgeData edge;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final live =
        edge.state == CycleEdgeState.taken ||
        edge.state == CycleEdgeState.current;
    return Opacity(
      opacity: edge.state == CycleEdgeState.notTaken ? 0.55 : 1,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: Tk.s2, vertical: 1),
        decoration: BoxDecoration(
          color: live ? Palette.accentSoft : Palette.surfaceRaised,
          border: Border.all(color: live ? Palette.accent : Palette.rule),
          borderRadius: BorderRadius.circular(Tk.rPill),
        ),
        child: Text(
          t('canvas.branch.${edge.branch}'),
          style: flowText(
            Tk.t2xs,
            w: FontWeight.w600,
            color: live ? Palette.accentStrong : Palette.muted,
          ),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
      ),
    );
  }
}
