import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/json.dart';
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

PayloadDto _doc(
  String adminState,
  String cfoState,
  String deptState,
  int currentStep,
) => PayloadDto({
  'status': 'IN_REVIEW',
  'currentStep': currentStep,
  'revision': 1,
  'pendingHolders': [
    {'id': 'u1', 'name': 'Mona Admin'},
  ],
  'steps': <PayloadDto>[],
  'workflowSteps': <PayloadDto>[],
  'cycleGraph': {
    'nodes': [
      {
        'id': 'trigger',
        'kind': 'trigger',
        'label': 'canvas.triggerLabel',
        'posX': 40,
        'posY': 160,
        'ownerName': null,
        'ownerRole': null,
        'stepNo': null,
        'condition': null,
        'requiresSignature': false,
        'state': 'completed',
      },
      {
        'id': 'admin',
        'kind': 'approval',
        'label': 'administrator',
        'posX': 380,
        'posY': 160,
        'ownerName': null,
        'ownerRole': 'administrator',
        'stepNo': 1,
        'condition': {'field': 'amount', 'op': 'gt'},
        'requiresSignature': true,
        'state': adminState,
      },
      {
        'id': 'cfo',
        'kind': 'approval',
        'label': 'cfo',
        'posX': 720,
        'posY': 40,
        'ownerName': null,
        'ownerRole': 'cfo',
        'stepNo': 2,
        'condition': null,
        'requiresSignature': false,
        'state': cfoState,
      },
      {
        'id': 'dept',
        'kind': 'approval',
        'label': 'dept_manager',
        'posX': 720,
        'posY': 300,
        'ownerName': null,
        'ownerRole': 'dept_manager',
        'stepNo': 3,
        'condition': null,
        'requiresSignature': false,
        'state': deptState,
      },
      {
        'id': 'gm',
        'kind': 'approval',
        'label': 'gm',
        'posX': 1060,
        'posY': 160,
        'ownerName': null,
        'ownerRole': 'gm',
        'stepNo': 4,
        'condition': null,
        'requiresSignature': false,
        'state': 'upcoming',
      },
    ],
    'edges': [
      {
        'from': 'trigger',
        'to': 'admin',
        'branch': null,
        'state': adminState == 'current' ? 'current' : 'taken',
      },
      {
        'from': 'admin',
        'to': 'cfo',
        'branch': 'true',
        'state': cfoState == 'not_taken' ? 'not_taken' : 'upcoming',
      },
      {
        'from': 'admin',
        'to': 'dept',
        'branch': 'false',
        'state': deptState == 'current' ? 'current' : 'upcoming',
      },
      {
        'from': 'cfo',
        'to': 'gm',
        'branch': null,
        'state': cfoState == 'not_taken' ? 'not_taken' : 'upcoming',
      },
      {'from': 'dept', 'to': 'gm', 'branch': null, 'state': 'upcoming'},
    ],
    'takenBranchByNode': adminState == 'completed'
        ? {'admin': 'false'}
        : <String, String>{},
  },
});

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
    expect(states.takenBranchByNode, {'admin': 'false'});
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
    );
    expect(graph.nodes.map((n) => n.state), [
      CycleNodeState.completed,
      CycleNodeState.completed,
      CycleNodeState.current,
      CycleNodeState.upcoming,
    ]);
  });

  testWidgets(
    'the section draws both branch wires and moves the highlight on the next poll',
    (tester) async {
      tester.view.physicalSize = const Size(900, 1400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const t = Strings('en');
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: CycleGraphSection(
                doc: _doc('current', 'upcoming', 'upcoming', 1),
                t: t,
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      expect(find.text('Condition met'), findsOneWidget);
      expect(find.text('Otherwise'), findsOneWidget);
      expect(find.textContaining('Mona Admin'), findsWidgets);

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: CycleGraphSection(
                doc: _doc('completed', 'not_taken', 'current', 3),
                t: t,
              ),
            ),
          ),
        ),
      );
      await tester.pump();
      expect(find.textContaining('Branch not taken'), findsWidgets);
      expect(tester.takeException(), isNull);
    },
  );
}
