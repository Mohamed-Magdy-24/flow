import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_node_chip.dart';

/// The small marks under a node's name: its condition (and the side
/// taken) and whether it needs a signature.
class CycleNodeBadges extends StatelessWidget {
  const CycleNodeBadges({super.key, required this.dto, required this.t});

  final CycleBoardNodeDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final node = dto.node;
    if (!node.hasCondition && !node.requiresSignature) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.only(top: 2),
      child: Wrap(
        spacing: Tk.s1,
        children: [
          if (node.hasCondition)
            CycleNodeChip(
              icon: LucideIcons.gitBranch,
              label: dto.takenSide == null
                  ? t('canvas.condition')
                  : t('canvas.branch.${dto.takenSide}'),
            ),
          if (node.requiresSignature)
            CycleNodeChip(label: t('flow.needsSignature')),
        ],
      ),
    );
  }
}
