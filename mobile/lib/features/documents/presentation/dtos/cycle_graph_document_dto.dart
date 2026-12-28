import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_state_resolver.dart';

/// DTO adapter: the graph to draw for this paper, parsed once from
/// the document record so no widget reads it. The graph is the
/// server's saved canvas with its states when it sent one, otherwise
/// a linear canvas synthesised from the stages, states derived here.
CycleGraphData graphForDocument(DocumentRecordDto doc) {
  final sent = doc.sentCycleGraph;
  if (sent != null) return sent;
  final stages = [...doc.workflowSteps]
    ..sort((a, b) => (a.stepNo ?? 0).compareTo(b.stepNo ?? 0));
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
        id: 'stage-${stages[i].stepNoRaw}',
        kind: 'approval',
        label: stages[i].roleCode ?? 'canvas.personLabel',
        posX: 380.0 + (i % 3) * 340,
        posY: 40.0 + (i ~/ 3) * 180,
        ownerName: stages[i].assigneeName?.toString(),
        ownerRole: stages[i].roleCode,
        stepNo: stages[i].stepNo,
        hasCondition: false,
        requiresSignature: stages[i].requiresSignature,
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
    status: '${doc.status}',
    currentStep: doc.currentStep,
    revision: doc.revision ?? 1,
    decisions: doc.steps
        .map(
          (s) => CycleDecisionData(
            stepNo: s.stepNo ?? 0,
            revision: s.revision ?? 1,
            decision: s.decision,
            decidedAt: s.decidedAt == null
                ? null
                : DateTime.tryParse(s.decidedAt!),
            branchSide: s.branchSide,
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
