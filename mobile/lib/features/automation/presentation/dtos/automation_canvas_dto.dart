import 'dart:math' as math;
import 'dart:ui' show Offset;

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_canvas_cubit.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_phase.dart';

/// One card placed on the board, display-ready.
class AutomationCanvasNodeDto {
  const AutomationCanvasNodeDto({
    required this.id,
    required this.label,
    required this.kindLabel,
    required this.kind,
    required this.at,
    required this.selected,
    required this.simulated,
  });

  final String id;
  final String label;
  final String kindLabel;
  final String kind;
  final Offset at;
  final bool selected;
  final bool simulated;
}

/// One wire placed on the board, with its side's word when it has one.
class AutomationCanvasEdgeDto {
  const AutomationCanvasEdgeDto({
    required this.from,
    required this.to,
    required this.sideLabel,
    required this.simulated,
  });

  final Offset from;
  final Offset to;
  final String? sideLabel;
  final bool simulated;

  Offset get labelAt => Offset(
    (from.dx + to.dx) / 2 + automationNodeWidth / 2,
    (from.dy + to.dy) / 2 + automationNodeHeight / 2,
  );
}

/// Everything the canvas screen prints.
class AutomationCanvasViewDto {
  const AutomationCanvasViewDto({
    required this.phase,
    required this.failureLabel,
    required this.optionsFailureLabel,
    required this.title,
    required this.subtitle,
    required this.statusLabel,
    required this.statusTone,
    required this.versionLine,
    required this.nodes,
    required this.edges,
    required this.boardWidth,
    required this.boardHeight,
    required this.inspector,
    required this.emptyLabel,
  });

  factory AutomationCanvasViewDto.fromState(
    ResourceState<WorkflowCanvasData> state, {
    required Strings strings,
  }) {
    final resolved = automationPhaseOf(state, strings);
    final data = state is ResourceLoaded<WorkflowCanvasData>
        ? state.data
        : null;
    if (data == null) {
      return AutomationCanvasViewDto(
        phase: resolved.phase,
        failureLabel: resolved.failureLabel,
        optionsFailureLabel: null,
        title: strings('automationWorkflowsTitle'),
        subtitle: strings('automationCanvasViewSubtitle'),
        statusLabel: '',
        statusTone: Tone.neutral,
        versionLine: '',
        nodes: const [],
        edges: const [],
        boardWidth: 0,
        boardHeight: 0,
        inspector: null,
        emptyLabel: strings('automationCanvasEmpty'),
      );
    }
    final detail = data.detail;
    final placed = placeCanvasNodes(detail.definition.nodes);
    Offset? at(String id) => placed
        .where((node) => node.id == id)
        .map((node) => node.at)
        .firstOrNull;
    final selected = detail.definition.nodeById(data.selectedNodeId ?? '');
    return AutomationCanvasViewDto(
      phase: resolved.phase,
      failureLabel: resolved.failureLabel,
      optionsFailureLabel: data.optionsFailed ? strings('failed') : null,
      title: automationWorkflowName(strings, detail),
      subtitle: strings('automationCanvasViewSubtitle'),
      statusLabel: catalogueSentence(
        strings,
        'automation.workflows.state',
        detail.status,
      ),
      statusTone: AutomationStatus.fromCode(detail.status).tone,
      versionLine: automationCanvasVersionLine(
        strings,
        detail,
        savedVersionNo: data.savedVersionNo,
      ),
      nodes: [
        for (final node in placed)
          AutomationCanvasNodeDto(
            id: node.id,
            label: automationCanvasNodeLabel(strings, node.node),
            kindLabel: automationCanvasKindLabel(strings, node.node.kind),
            kind: node.node.kind,
            at: node.at,
            selected: node.id == data.selectedNodeId,
            simulated: data.result?.visited(node.id) ?? false,
          ),
      ],
      edges: [
        for (var i = 0; i < detail.definition.edges.length; i++)
          if (at(detail.definition.edges[i].from) case final Offset from)
            if (at(detail.definition.edges[i].to) case final Offset to)
              AutomationCanvasEdgeDto(
                from: from,
                to: to,
                sideLabel: automationCanvasSideLabel(
                  strings,
                  detail.definition.edges[i].when,
                ),
                simulated: data.result?.tookEdge(i) ?? false,
              ),
      ],
      boardWidth: placed.isEmpty
          ? 0
          : placed.map((node) => node.at.dx).reduce(math.max) +
                automationNodeWidth +
                automationCanvasPad,
      boardHeight: placed.isEmpty
          ? 0
          : placed.map((node) => node.at.dy).reduce(math.max) +
                automationNodeHeight +
                automationCanvasPad,
      inspector: selected == null
          ? null
          : automationInspectorOf(strings, selected),
      emptyLabel: strings('automationCanvasEmpty'),
    );
  }

  final AutomationPhase phase;
  final String? failureLabel;
  final String? optionsFailureLabel;
  final String title;
  final String subtitle;
  final String statusLabel;
  final Tone statusTone;
  final String versionLine;
  final List<AutomationCanvasNodeDto> nodes;
  final List<AutomationCanvasEdgeDto> edges;
  final double boardWidth;
  final double boardHeight;
  final AutomationInspectorDto? inspector;
  final String emptyLabel;

  bool get showEmpty => phase == AutomationPhase.ready && nodes.isEmpty;
  bool get showBoard => nodes.isNotEmpty;
}
