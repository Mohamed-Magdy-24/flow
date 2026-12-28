import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph.dart';

/// Trigger -> admin (condition) --true--> CFO -> GM; --false--> dept manager -> GM.
CycleGraphNodeData _node(String id, String kind, int? stepNo) =>
    CycleGraphNodeData(
      id: id,
      kind: kind,
      label: id,
      posX: 0,
      posY: 0,
      ownerName: null,
      ownerRole: null,
      stepNo: stepNo,
      hasCondition: id == 'admin',
      requiresSignature: false,
      state: CycleNodeState.upcoming,
    );

final _nodes = [
  _node('trigger', 'trigger', null),
  _node('admin', 'approval', 1),
  _node('cfo', 'approval', 2),
  _node('dept', 'approval', 3),
  _node('gm', 'approval', 4),
];
const _edges = [
  CycleGraphEdgeData(
    from: 'trigger',
    to: 'admin',
    branch: null,
    state: CycleEdgeState.upcoming,
  ),
  CycleGraphEdgeData(
    from: 'admin',
    to: 'cfo',
    branch: 'true',
    state: CycleEdgeState.upcoming,
  ),
  CycleGraphEdgeData(
    from: 'admin',
    to: 'dept',
    branch: 'false',
    state: CycleEdgeState.upcoming,
  ),
  CycleGraphEdgeData(
    from: 'cfo',
    to: 'gm',
    branch: null,
    state: CycleEdgeState.upcoming,
  ),
  CycleGraphEdgeData(
    from: 'dept',
    to: 'gm',
    branch: null,
    state: CycleEdgeState.upcoming,
  ),
];

CycleDecisionData _approved(int stepNo, String at) => CycleDecisionData(
  stepNo: stepNo,
  revision: 1,
  decision: 'approved',
  decidedAt: DateTime.parse(at),
  branchSide: null,
);

void main() {
  test('the admin node is current while the paper waits there, both branches ahead', () {
    final states = cycleGraphStates(
      nodes: _nodes,
      edges: _edges,
      status: 'IN_REVIEW',
      currentStep: 1,
      revision: 1,
      decisions: const [],
    );
    expect(states.nodeStates['admin'], CycleNodeState.current);
    expect(states.nodeStates['cfo'], CycleNodeState.upcoming);
    expect(states.nodeStates['dept'], CycleNodeState.upcoming);
    expect(states.edgeStates.first, CycleEdgeState.current);
  });

  test('the highlight moves down the false side and the true side dims', () {
    final states = cycleGraphStates(
      nodes: _nodes,
      edges: _edges,
      status: 'IN_REVIEW',
      currentStep: 3,
      revision: 1,
      decisions: [_approved(1, '2026-12-24T10:00:00Z')],
    );
    expect(states.nodeStates['admin'], CycleNodeState.completed);
    expect(states.nodeStates['dept'], CycleNodeState.current);
    expect(states.nodeStates['cfo'], CycleNodeState.notTaken);
    expect(states.nodeStates['gm'], CycleNodeState.upcoming);
    expect(states.takenBranchByNode, const TakenBranches({'admin': 'false'}));
    expect(states.edgeStates, [
      CycleEdgeState.taken,
      CycleEdgeState.notTaken,
      CycleEdgeState.current,
      CycleEdgeState.notTaken,
      CycleEdgeState.upcoming,
    ]);
  });

  test('a payload without a canvas synthesises the graph from the stages', () {
    final graph = graphForDocument(
      DocumentRecordDto.fromPayload(
        PayloadDto({
          'status': 'IN_REVIEW',
          'currentStep': 2,
          'revision': 1,
          'workflowSteps': [
            {'stepNo': 1, 'roleCode': 'dept_manager'},
            {'stepNo': 2, 'roleCode': 'factory_manager'},
            {'stepNo': 3, 'roleCode': 'cfo'},
          ],
          'steps': [
            {
              'step_no': 1,
              'revision': 1,
              'decision': 'approved',
              'decided_at': '2026-12-24T10:00:00Z',
            },
          ],
        }),
      ),
    );
    expect(graph.nodes.map((n) => n.state), [
      CycleNodeState.completed,
      CycleNodeState.completed,
      CycleNodeState.current,
      CycleNodeState.upcoming,
    ]);
  });
}
