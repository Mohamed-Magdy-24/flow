part of '../cycle_graph.dart';

/// The graph to draw for this paper: the server's saved canvas with its states when it
/// sent one, otherwise a linear canvas synthesised from the stages, states derived here.
CycleGraphData graphForDocument(PayloadDto doc) {
  final sent = doc['cycleGraph'];
  if (sent is Map) {
    final graph = PayloadDto.fromDynamic(sent);
    final nodes = _maps(graph['nodes'])
        .map(
          (n) => CycleGraphNodeData(
            id: '${n['id']}',
            kind: '${n['kind']}',
            label: '${n['label'] ?? ''}',
            posX: (n.number('posX'))?.toDouble() ?? 0,
            posY: (n.number('posY'))?.toDouble() ?? 0,
            ownerName: n.string('ownerName'),
            ownerRole: n.string('ownerRole'),
            stepNo: (n.number('stepNo'))?.toInt(),
            hasCondition: n.hasValue('condition'),
            requiresSignature: n.boolean('requiresSignature') == true,
            state: _nodeState(n['state']),
          ),
        )
        .toList();
    if (nodes.isNotEmpty) {
      final takenRaw = graph['takenBranchByNode'];
      return CycleGraphData(
        nodes: nodes,
        edges: _maps(graph['edges'])
            .map(
              (e) => CycleGraphEdgeData(
                from: '${e['from']}',
                to: '${e['to']}',
                branch: e.string('branch'),
                state: _edgeState(e['state']),
              ),
            )
            .toList(),
        takenBranchByNode: takenRaw is Map
            ? takenRaw.map((k, v) => MapEntry('$k', '$v'))
            : const {},
      );
    }
  }
  final stages = _maps(doc['workflowSteps'])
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
        id: 'stage-${stages[i]['stepNo']}',
        kind: 'approval',
        label: '${stages[i]['roleCode'] ?? 'canvas.personLabel'}',
        posX: 380.0 + (i % 3) * 340,
        posY: 40.0 + (i ~/ 3) * 180,
        ownerName: stages[i]['assigneeName'] as String?,
        ownerRole: stages[i]['roleCode'] as String?,
        stepNo: (stages[i]['stepNo'] as num?)?.toInt(),
        hasCondition: false,
        requiresSignature: stages[i]['requiresSignature'] == true,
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
    status: '${doc['status']}',
    currentStep: (doc.number('currentStep'))?.toInt(),
    revision: (doc.number('revision'))?.toInt() ?? 1,
    decisions: _maps(doc['steps'])
        .map(
          (s) => CycleDecisionData(
            stepNo: (s.number('step_no'))?.toInt() ?? 0,
            revision: (s.number('revision'))?.toInt() ?? 1,
            decision: s.string('decision'),
            decidedAt: !s.hasValue('decided_at')
                ? null
                : DateTime.tryParse('${s['decided_at']}'),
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
