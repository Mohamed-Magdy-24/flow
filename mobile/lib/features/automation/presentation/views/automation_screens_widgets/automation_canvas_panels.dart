import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_editor_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_simulation_dto.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_board.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_links.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_node_editor.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_simulation_panel.dart';

/// Title, subtitle, state badge and version line above the tools.
class AutomationCanvasHeading extends StatelessWidget {
  const AutomationCanvasHeading({super.key, required this.dto});

  final AutomationCanvasViewDto dto;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        dto.title,
        style: flowText(
          Tk.tDisplay,
          w: FontWeight.w600,
          height: 1.15,
          letter: -0.68,
        ),
      ),
      const SizedBox(height: Tk.s2),
      Text(
        dto.subtitle,
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s3),
      if (dto.statusLabel.isNotEmpty)
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            FlowBadge(dto.statusLabel, tone: dto.statusTone),
            Text(
              dto.versionLine,
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ],
        ),
    ],
  );
}

/// Board, inspector, links and test route for a drawing with cards.
class AutomationCanvasBoardPanel extends StatelessWidget {
  const AutomationCanvasBoardPanel({
    super.key,
    required this.strings,
    required this.cubit,
    required this.dto,
    required this.editor,
    required this.onSelect,
  });

  final Strings strings;
  final WorkflowCanvasCubit cubit;
  final AutomationCanvasViewDto dto;
  final AutomationCanvasEditorDto editor;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        BlocSelector<
          WorkflowCanvasCubit,
          ResourceState<WorkflowCanvasData>,
          ({bool expanded, bool dragging})
        >(
          selector: (state) => state is ResourceLoaded<WorkflowCanvasData>
              ? (expanded: state.data.expanded, dragging: state.data.dragging)
              : (expanded: false, dragging: false),
          builder: (context, board) => AutomationCanvasBoard(
            strings: t,
            dto: dto,
            controller: cubit.boardController,
            expanded: board.expanded,
            dragging: board.dragging,
            onSelect: onSelect,
            onMove: cubit.moveNode,
            onDragging: cubit.setDragging,
            onToggleExpanded: cubit.toggleExpanded,
          ),
        ),
        if (editor.node case final node?) ...[
          const SizedBox(height: Tk.s3),
          AutomationNodeEditor(
            strings: t,
            node: node,
            onRename: ({labelEn, labelAr}) =>
                cubit.renameNode(node.id, labelEn: labelEn, labelAr: labelAr),
            onPatch: (patch) => cubit.patchConfig(node.id, patch),
            onConnect: (side) => cubit.armConnect(node.id, side),
            onDelete: () => cubit.removeNode(node.id),
            commentDraft: editor.commentDraft,
            onCommentDraft: cubit.setCommentDraft,
            onAddComment: () => cubit.addComment(node.id),
          ),
        ],
        if (editor.edges.isNotEmpty) ...[
          const SizedBox(height: Tk.s3),
          AutomationCanvasLinks(
            strings: t,
            edges: editor.edges,
            onDelete: cubit.removeEdge,
          ),
        ],
        const SizedBox(height: Tk.s3),
        BlocSelector<
          WorkflowCanvasCubit,
          ResourceState<WorkflowCanvasData>,
          AutomationSimulationDto
        >(
          selector: (state) => AutomationSimulationDto.fromData(
            state is ResourceLoaded<WorkflowCanvasData> ? state.data : null,
            strings: t,
          ),
          builder: (context, sim) => AutomationSimulationPanel(
            dto: sim,
            onInput: cubit.setInput,
            onRun: cubit.runSimulation,
            onClear: cubit.clearSimulation,
          ),
        ),
      ],
    );
  }
}
