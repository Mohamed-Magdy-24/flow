import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';

/// The glyph in a cycle node's tile: a tick once decided, a return
/// arrow when sent back, else what the node is.
class CycleNodeIcon extends StatelessWidget {
  const CycleNodeIcon({super.key, required this.node});

  final CycleGraphNodeData node;

  @override
  Widget build(BuildContext context) {
    final state = node.state;
    final icon = switch (state) {
      CycleNodeState.completed => LucideIcons.check,
      CycleNodeState.returned => LucideIcons.undo2,
      _ => switch (node.kind) {
        'trigger' => LucideIcons.play,
        'action' => LucideIcons.zap,
        'approval' => LucideIcons.userCheck,
        _ => LucideIcons.circle,
      },
    };
    return Container(
      width: 30,
      height: 30,
      decoration: BoxDecoration(
        color: switch (state) {
          CycleNodeState.current => Palette.accent,
          CycleNodeState.completed => Palette.successBg,
          CycleNodeState.returned => Palette.warningBg,
          _ => Palette.surfaceMuted,
        },
        borderRadius: BorderRadius.circular(Tk.rSm),
      ),
      child: Icon(
        icon,
        size: 16,
        color: switch (state) {
          CycleNodeState.current => Palette.accentInk,
          CycleNodeState.completed => Palette.success,
          CycleNodeState.returned => Palette.warning,
          _ => Palette.muted,
        },
      ),
    );
  }
}
