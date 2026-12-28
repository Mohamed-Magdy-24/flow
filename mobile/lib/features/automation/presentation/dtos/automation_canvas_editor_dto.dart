import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/automation/domain/automation_canvas_catalog.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_data.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_node_editor_dto.dart';

/// One wire as a row a thumb can delete, since wires are hard to tap.
class AutomationEdgeRowDto {
  const AutomationEdgeRowDto({required this.index, required this.label});

  final int index;
  final String label;
}

/// The editor chrome around the board: add choices, history, pending
/// wire, standing issues, wires, and the selected card's inspector.
class AutomationCanvasEditorDto {
  const AutomationCanvasEditorDto({
    required this.dirty,
    required this.busy,
    required this.canUndo,
    required this.canRedo,
    required this.pendingLabel,
    required this.issueLines,
    required this.edges,
    required this.addOptions,
    required this.node,
    this.commentDraft = '',
  });

  factory AutomationCanvasEditorDto.fromData(
    WorkflowCanvasData? data, {
    required Strings strings,
  }) {
    if (data == null) {
      return const AutomationCanvasEditorDto(
        dirty: false,
        busy: false,
        canUndo: false,
        canRedo: false,
        pendingLabel: null,
        issueLines: [],
        edges: [],
        addOptions: [],
        node: null,
      );
    }
    final definition = data.definition;
    String labelOf(String id) {
      final node = definition.nodeById(id);
      return node == null ? id : automationCanvasNodeLabel(strings, node);
    }

    final selected = definition.nodeById(data.selectedNodeId ?? '');
    final pending = data.pending;
    return AutomationCanvasEditorDto(
      dirty: data.dirty,
      busy: data.busy,
      canUndo: data.canUndo,
      canRedo: data.canRedo,
      pendingLabel: pending == null
          ? null
          : pending.side == null
          ? strings('canvasConnectHint')
          : strings('canvasConnectHintSide').replaceAll(
              '{side}',
              automationCanvasSideLabel(strings, pending.side) ?? '',
            ),
      issueLines: [
        for (final issue in data.issues)
          '${issue.nodeId == null ? strings('automationCanvasWholeWorkflow') : labelOf(issue.nodeId!)}: '
              '${catalogueSentence(strings, 'errors.detail', issue.code)}',
      ],
      edges: [
        for (var i = 0; i < definition.edges.length; i++)
          AutomationEdgeRowDto(
            index: i,
            label:
                '${labelOf(definition.edges[i].from)}'
                '${definition.edges[i].when == null ? '' : ' (${automationCanvasSideLabel(strings, definition.edges[i].when)})'}'
                ' → ${labelOf(definition.edges[i].to)}',
          ),
      ],
      addOptions: [
        for (final kind in automationNodeKinds)
          AutomationEditorOptionDto(
            value: kind,
            label: automationCanvasKindLabel(strings, kind),
          ),
      ],
      commentDraft: data.commentDraft,
      node: selected == null
          ? null
          : automationNodeEditorOf(strings, data, selected),
    );
  }

  final bool dirty;
  final bool busy;
  final bool canUndo;
  final bool canRedo;
  final String? pendingLabel;
  final List<String> issueLines;
  final List<AutomationEdgeRowDto> edges;
  final List<AutomationEditorOptionDto> addOptions;
  final AutomationNodeEditorDto? node;
  final String commentDraft;
}
