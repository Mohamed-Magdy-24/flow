import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_payload_rows.dart';

/// One placed node of the board, with every word it prints.
class CycleBoardNodeDto {
  const CycleBoardNodeDto({
    required this.node,
    required this.label,
    required this.subLine,
    required this.takenSide,
  });

  final CycleGraphNodeData node;
  final String label;
  final String subLine;
  final String? takenSide;
}

/// The cycle board, display-ready: the graph plus each node's label
/// and sub-line, parsed once from the document.
class CycleGraphBoardDto {
  const CycleGraphBoardDto({required this.graph, required this.nodes});

  factory CycleGraphBoardDto.fromGraph(
    CycleGraphData graph,
    PayloadDto doc,
    Strings t,
  ) => CycleGraphBoardDto(
    graph: graph,
    nodes: [
      for (final node in graph.nodes)
        CycleBoardNodeDto(
          node: node,
          label: node.labelFor(t),
          subLine: _subLine(node, doc, t),
          takenSide: graph.takenBranchByNode[node.id],
        ),
    ],
  );

  final CycleGraphData graph;
  final List<CycleBoardNodeDto> nodes;

  String get signature => graph.nodes.map((node) => node.id).join('|');

  static String _subLine(CycleGraphNodeData node, PayloadDto doc, Strings t) {
    final parts = <String>[];
    if (node.stepNo != null) {
      parts.add(t('flow.stage').replaceAll('{n}', '${node.stepNo}'));
    }
    if (node.state == CycleNodeState.current) {
      final holders = payloadRows(doc.value('pendingHolders'))
          .map((holder) => '${holder.value('name') ?? ''}')
          .where((name) => name.isNotEmpty)
          .join(t('detailNameSep'));
      parts.add(
        holders.isEmpty ? t(node.state.labelKey) : Strings.iso(holders),
      );
    } else if (node.state == CycleNodeState.completed && node.stepNo != null) {
      final revision = (doc.number('revision'))?.toInt() ?? 1;
      final decided = payloadRows(doc.value('steps'))
          .where(
            (step) =>
                (step.number('step_no'))?.toInt() == node.stepNo &&
                (step.number('revision'))?.toInt() == revision &&
                step.value('decision') == 'approved' &&
                step.hasValue('assignee_name'),
          )
          .firstOrNull;
      parts.add(
        decided == null
            ? t(node.state.labelKey)
            : t('flow.approvedByNoDate').replaceAll(
                '{name}',
                Strings.iso('${decided.value('assignee_name')}'),
              ),
      );
    } else {
      parts.add(t(node.state.labelKey));
    }
    return parts.join(' · ');
  }
}
