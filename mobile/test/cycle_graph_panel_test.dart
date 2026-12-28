import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph.dart';

DocumentRecordDto _doc(
  String adminState,
  String cfoState,
  String deptState,
  int currentStep,
) => DocumentRecordDto.fromPayload(
  PayloadDto({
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
  }),
);

CycleGraphPanel _panel(DocumentRecordDto doc, Strings t) => CycleGraphPanel(
  board: CycleGraphBoardDto.fromGraph(graphForDocument(doc), doc, t),
  progress: PaperProgressDto.fromDocument(doc),
  t: t,
);

void main() {
  testWidgets(
    'the panel draws both branch wires and moves the highlight on the next poll',
    (tester) async {
      tester.view.physicalSize = const Size(900, 1400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const t = Strings('en');
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: _panel(_doc('current', 'upcoming', 'upcoming', 1), t),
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
              child: _panel(_doc('completed', 'not_taken', 'current', 3), t),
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
