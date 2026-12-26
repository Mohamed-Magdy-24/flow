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
            posX: (n['posX'] as num?)?.toDouble() ?? 0,
            posY: (n['posY'] as num?)?.toDouble() ?? 0,
            ownerName: n['ownerName'] as String?,
            ownerRole: n['ownerRole'] as String?,
            stepNo: (n['stepNo'] as num?)?.toInt(),
            hasCondition: n['condition'] != null,
            requiresSignature: n['requiresSignature'] == true,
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
                branch: e['branch'] as String?,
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
          ((a['stepNo'] as num?) ?? 0).compareTo((b['stepNo'] as num?) ?? 0),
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
    currentStep: (doc['currentStep'] as num?)?.toInt(),
    revision: (doc['revision'] as num?)?.toInt() ?? 1,
    decisions: _maps(doc['steps'])
        .map(
          (s) => CycleDecisionData(
            stepNo: (s['step_no'] as num?)?.toInt() ?? 0,
            revision: (s['revision'] as num?)?.toInt() ?? 1,
            decision: s['decision'] as String?,
            decidedAt: s['decided_at'] == null
                ? null
                : DateTime.tryParse('${s['decided_at']}'),
            branchSide: s['branch_side'] as String?,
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
