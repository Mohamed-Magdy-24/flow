import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';

class CycleLegendSwatch extends StatelessWidget {
  const CycleLegendSwatch({
    super.key,
    required this.state,
    required this.label,
  });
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
