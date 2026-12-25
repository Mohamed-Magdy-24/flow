part of '../cycle_graph.dart';

class _LegendSwatch extends StatelessWidget {
  const _LegendSwatch({required this.state, required this.label});
  final CycleNodeState state;
  final String label;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 14,
        height: 10,
        decoration: BoxDecoration(
          color: switch (state) {
            CycleNodeState.completed => Palette.surfaceMuted,
            CycleNodeState.current => Palette.accentSoft,
            CycleNodeState.upcoming => Palette.surfaceRaised,
            _ => Palette.surface,
          },
          border: Border.all(
            color: state == CycleNodeState.current
                ? Palette.accent
                : Palette.borderStrong,
            width: state == CycleNodeState.current ? 2 : 1,
          ),
          borderRadius: BorderRadius.circular(Tk.rXs),
        ),
      ),
      const SizedBox(width: Tk.s1),
      Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
    ],
  );
}
