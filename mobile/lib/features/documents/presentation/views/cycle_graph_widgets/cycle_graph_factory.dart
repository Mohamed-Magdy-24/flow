import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_payload_rows.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_state_resolver.dart';

/// The graph to draw for this paper: the server's saved canvas with its states when it
/// sent one, otherwise a linear canvas synthesised from the stages, states derived here.
CycleGraphData graphForDocument(PayloadDto doc) {
  final sent = doc.value('cycleGraph');
  if (sent is Map) {
    final graph = PayloadDto.fromDynamic(sent);
    final nodes = payloadRows(graph.value('nodes'))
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
            requiresSignature: n.boolean('requiresSignature') == true,
            state: CycleNodeState.fromWire(n.value('state')),
          ),
        )
        .toList();
    if (nodes.isNotEmpty) {
      final takenRaw = graph.value('takenBranchByNode');
      return CycleGraphData(
        nodes: nodes,
        edges: payloadRows(graph.value('edges'))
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
  }
  final stages = payloadRows(doc.value('workflowSteps'))
    ..sort(
      (a, b) =>
          ((a.number('stepNo')) ?? 0).compareTo((b.number('stepNo')) ?? 0),
    );
  final nodes = <CycleGraphNodeData>[
    const CycleGraphNodeData(
      id: 'trigger',
      kind: 'trigger',
      label: 'canvas.triggerLabel',
      posX: 40,
      posY: 40,
      ownerName: null,
      ownerRole: null,
      stepNo: null,
      hasCondition: false,
      requiresSignature: false,
      state: CycleNodeState.upcoming,
    ),
    for (var i = 0; i < stages.length; i++)
      CycleGraphNodeData(
        id: 'stage-${stages[i].value('stepNo')}',
        kind: 'approval',
        label: stages[i].string('roleCode') ?? 'canvas.personLabel',
        posX: 380.0 + (i % 3) * 340,
        posY: 40.0 + (i ~/ 3) * 180,
        ownerName: stages[i].string('assigneeName'),
        ownerRole: stages[i].string('roleCode'),
        stepNo: (stages[i].number('stepNo'))?.toInt(),
        hasCondition: false,
        requiresSignature: stages[i].boolean('requiresSignature'),
        state: CycleNodeState.upcoming,
      ),
  ];
  final edges = <CycleGraphEdgeData>[
    for (var i = 0; i + 1 < nodes.length; i++)
      CycleGraphEdgeData(
        from: nodes[i].id,
        to: nodes[i + 1].id,
        branch: null,
        state: CycleEdgeState.upcoming,
      ),
  ];
  final states = cycleGraphStates(
    nodes: nodes,
    edges: edges,
    status: '${doc.value('status')}',
    currentStep: (doc.number('currentStep'))?.toInt(),
    revision: (doc.number('revision'))?.toInt() ?? 1,
    decisions: payloadRows(doc.value('steps'))
        .map(
          (s) => CycleDecisionData(
            stepNo: (s.number('step_no'))?.toInt() ?? 0,
            revision: (s.number('revision'))?.toInt() ?? 1,
            decision: s.string('decision'),
            decidedAt: !s.hasValue('decided_at')
                ? null
                : DateTime.tryParse('${s.value('decided_at')}'),
            branchSide: s.string('branch_side'),
          ),
        )
        .toList(),
  );
  return CycleGraphData(
    nodes: nodes
        .map(
          (n) =>
              n.withState(states.nodeStates[n.id] ?? CycleNodeState.upcoming),
        )
        .toList(),
    edges: [
      for (var i = 0; i < edges.length; i++)
        edges[i].withState(states.edgeStates[i]),
    ],
    takenBranchByNode: states.takenBranchByNode,
  );
}
