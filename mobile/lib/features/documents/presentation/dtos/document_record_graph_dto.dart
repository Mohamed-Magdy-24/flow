import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';

/// The server's saved canvas with its states, when it sent one with
/// nodes; null when there is none and the graph is synthesised from
/// the stages instead.
CycleGraphData? sentCycleGraphFromPayload(Object? sent) {
  if (sent is! Map) return null;
  final graph = PayloadDto.fromDynamic(sent);
  final nodes = graph
      .rows('nodes')
      .map(
        (n) => CycleGraphNodeData(
          id: '${n.value('id')}',
          kind: '${n.value('kind')}',
          label: '${n.value('label') ?? ''}',
          posX: (n.number('posX'))?.toDouble() ?? 0,
          posY: (n.number('posY'))?.toDouble() ?? 0,
          ownerName: n.string('ownerName'),
          ownerRole: n.string('ownerRole'),
          stepNo: (n.number('stepNo'))?.toInt(),
          hasCondition: n.hasValue('condition'),
          requiresSignature: n.boolean('requiresSignature'),
          state: CycleNodeState.fromWire(n.value('state')),
        ),
      )
      .toList();
  if (nodes.isEmpty) return null;
  final takenRaw = graph.value('takenBranchByNode');
  return CycleGraphData(
    nodes: nodes,
    edges: graph
        .rows('edges')
        .map(
          (e) => CycleGraphEdgeData(
            from: '${e.value('from')}',
            to: '${e.value('to')}',
            branch: e.string('branch'),
            state: CycleEdgeState.fromWire(e.value('state')),
          ),
        )
        .toList(),
    takenBranchByNode: takenRaw is Map
        ? TakenBranches(takenRaw.map((k, v) => MapEntry('$k', '$v')))
        : const TakenBranches.empty(),
  );
}

/// The wire shape of a sent canvas again, for the offline cache:
/// re-reading it gives the same graph.
Map<String, Object?>? cycleGraphToJson(CycleGraphData? graph) => graph == null
    ? null
    : {
        'nodes': [
          for (final n in graph.nodes)
            {
              'id': n.id,
              'kind': n.kind,
              'label': n.label,
              'posX': n.posX,
              'posY': n.posY,
              'ownerName': n.ownerName,
              'ownerRole': n.ownerRole,
              'stepNo': n.stepNo,
              'condition': n.hasCondition ? true : null,
              'requiresSignature': n.requiresSignature,
              'state': _nodeStateWire(n.state),
            },
        ],
        'edges': [
          for (final e in graph.edges)
            {
              'from': e.from,
              'to': e.to,
              'branch': e.branch,
              'state': _edgeStateWire(e.state),
            },
        ],
        'takenBranchByNode': graph.takenBranchByNode.toJson(),
      };

String _nodeStateWire(CycleNodeState state) => switch (state) {
  CycleNodeState.completed => 'completed',
  CycleNodeState.current => 'current',
  CycleNodeState.notTaken => 'not_taken',
  CycleNodeState.returned => 'returned',
  CycleNodeState.upcoming => 'upcoming',
};

String _edgeStateWire(CycleEdgeState state) => switch (state) {
  CycleEdgeState.taken => 'taken',
  CycleEdgeState.current => 'current',
  CycleEdgeState.notTaken => 'not_taken',
  CycleEdgeState.upcoming => 'upcoming',
};
