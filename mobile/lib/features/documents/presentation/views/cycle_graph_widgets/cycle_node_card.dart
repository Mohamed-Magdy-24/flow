import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_node_text.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_node_icon.dart';

/// One drawn node: the paper's place on it, breathing while current.
/// Full animation always, the paper is alive on this graph.
class CycleNodeCard extends StatelessWidget {
  const CycleNodeCard({
    super.key,
    required this.dto,
    required this.pulse,
    required this.t,
  });

  final CycleBoardNodeDto dto;
  final double pulse;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final state = dto.node.state;
    final breathe = 0.5 + 0.5 * math.sin(pulse * 2 * math.pi);
    return Semantics(
      label: '${dto.label} — ${dto.subLine}',
      child: Opacity(
        opacity: state == CycleNodeState.notTaken ? 0.48 : 1,
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: Tk.s2,
          ),
          decoration: BoxDecoration(
            color: switch (state) {
              CycleNodeState.completed => Palette.surfaceMuted,
              CycleNodeState.current => Palette.accentSoft,
              CycleNodeState.returned => Palette.warningBg,
              CycleNodeState.notTaken => Palette.surface,
              CycleNodeState.upcoming => Palette.surfaceRaised,
            },
            border: Border.all(
              color: switch (state) {
                CycleNodeState.current => Palette.accent,
                CycleNodeState.returned => Palette.warning,
                CycleNodeState.completed => Palette.borderStrong,
                _ => Palette.borderStrong,
              },
              width: state == CycleNodeState.current ? 2 : 1,
            ),
            borderRadius: BorderRadius.circular(Tk.rMd),
            boxShadow: state == CycleNodeState.current
                ? [
                    BoxShadow(
                      color: Palette.accentLine.withValues(
                        alpha: 0.25 + 0.45 * breathe,
                      ),
                      blurRadius: 6 + 10 * breathe,
                      spreadRadius: 1 + 3 * breathe,
                    ),
                  ]
                : null,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CycleNodeIcon(node: dto.node),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: CycleNodeText(dto: dto, t: t),
              ),
              if (state == CycleNodeState.current)
                CycleCurrentNodeDot(breathe: breathe),
            ],
          ),
        ),
      ),
    );
  }
}
