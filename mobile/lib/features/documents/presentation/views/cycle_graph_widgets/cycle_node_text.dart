import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_node_badges.dart';

/// A node's name, sub-line and badges.
class CycleNodeText extends StatelessWidget {
  const CycleNodeText({super.key, required this.dto, required this.t});

  final CycleBoardNodeDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final state = dto.node.state;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          dto.label,
          style: flowText(
            Tk.tSm,
            w: FontWeight.w600,
            color: state == CycleNodeState.current
                ? Palette.accentStrong
                : Palette.text,
          ),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        Text(
          dto.subLine,
          style: flowText(Tk.t2xs, color: Palette.muted),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        CycleNodeBadges(dto: dto, t: t),
      ],
    );
  }
}

/// The breathing dot on the node holding the paper.
class CycleCurrentNodeDot extends StatelessWidget {
  const CycleCurrentNodeDot({super.key, required this.breathe});

  final double breathe;

  @override
  Widget build(BuildContext context) => Container(
    width: 9,
    height: 9,
    decoration: BoxDecoration(
      color: Palette.accent.withValues(alpha: 0.55 + 0.45 * breathe),
      shape: BoxShape.circle,
      border: Border.all(color: Palette.surfaceRaised, width: 1.5),
    ),
  );
}
