import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';

PayloadDto _payload() => const PayloadDto({
  'id': 'd1',
  'number': 'PR-7',
  'status': 'IN_REVIEW',
  'summary': 'Parts',
  'currentStep': 2,
  'revision': 1,
  'amount': 1250,
  'currency': 'EGP',
  'creatorName': 'Mona',
  'version': 7,
  'siteCode': 'BNF',
  'typeCode': 'PR',
  'createdAt': '2026-12-27T10:00:00Z',
  'signatureRequired': true,
  'where': {
    'step': 2,
    'holders': [
      {'name': 'Omar', 'onBehalfOfName': 'Sara'},
    ],
  },
  'attachmentSlots': [
    {'key': 'invoice', 'nameEn': 'Invoice', 'required': true},
  ],
  'actions': {'approve': true, 'return': true, 'forward': true},
  'fields': [
    {'key': 'reason', 'labelEn': 'Reason'},
  ],
  'payload': {'reason': 'Spare parts', 'quantity': 3},
  'statuses': [
    {'code': 'DRAFT', 'nameEn': 'Draft'},
    {'code': 'stage-2', 'kind': 'stage', 'stepNo': 2},
  ],
  'currentStatus': {'code': 'stage-2'},
  'workflowSteps': [
    {'stepNo': 1, 'roleCode': 'dept_manager', 'assigneeName': 'Mona'},
    {'stepNo': 2, 'roleCode': 'cfo', 'requiresSignature': true},
    'junk-row',
  ],
  'steps': [
    {
      'step_no': 1,
      'revision': 1,
      'decision': 'approved',
      'assignee_name': 'Mona',
      'signed': true,
      'branch_side': 'true',
    },
    {'step_no': 2, 'revision': 1},
  ],
  'pendingHolders': [
    {'id': 'u2', 'name': 'Omar Admin', 'hasAvatar': true},
  ],
  'progress': {'stage': 2, 'total': 3, 'percent': 33, 'daysLeft': 4},
  'quorum': {'required': 3, 'approved': 1},
  'forecast': {'estimatedAt': '2026-12-30T10:00:00.000Z', 'samples': 12},
  'waitingReason': {'reason': 'Waiting', 'byName': 'Dina'},
  'myStageAccess': {'view': true, 'edit': false},
  'cycleGraph': {
    'nodes': [
      {
        'id': 'admin',
        'kind': 'approval',
        'label': 'administrator',
        'posX': 380,
        'posY': 160,
        'stepNo': 1,
        'condition': {'field': 'amount'},
        'requiresSignature': true,
        'state': 'current',
      },
    ],
    'edges': [
      {'from': 'trigger', 'to': 'admin', 'branch': 'true', 'state': 'taken'},
    ],
    'takenBranchByNode': {'admin': 'true'},
  },
});

void main() {
  test('factory parses the record into typed fields', () {
    final record = DocumentRecordDto.fromPayload(_payload());
    expect(record.id, 'd1');
    expect(record.number, 'PR-7');
    expect(record.isInReview, isTrue);
    expect(record.currentStep, 2);
    expect(record.version, 7);
    expect(record.signatureRequired, isTrue);
    expect(record.signatureOnFile, isFalse);
    expect(record.whereStep, 2);
    expect(record.whereHolders.single.name, 'Omar');
    expect(record.whereHolders.single.onBehalfOfName, 'Sara');
    expect(record.attachmentSlots.single.required, isTrue);
    expect(record.actions.approve, isTrue);
    expect(record.actions.delete, isFalse);
    expect(record.fields.single.key, 'reason');
    expect(record.payloadValues['reason'], 'Spare parts');
    expect(record.statuses.last.stepNo, 2);
    expect(record.currentStatusCode, 'stage-2');
    expect(record.workflowSteps, hasLength(2));
    // The unreadable row still counts toward stage totals.
    expect(record.workflowStepCount, 3);
    expect(record.steps.first.hasDecision, isTrue);
    expect(record.steps.first.branchSide, 'true');
    expect(record.steps.last.hasDecision, isFalse);
    expect(record.pendingHolders.single.initials, 'OA');
    // No blocker sent: pending holders stand in.
    expect(record.blockerHolders, isNull);
    expect(record.progress.percent, 33);
    expect(record.quorum.required, 3);
    expect(record.outlook.forecastSamples, 12);
    expect(record.outlook.waitingReasonBy, 'Dina');
    expect(record.outlook.stageView, isTrue);
    expect(record.sentCycleGraph?.nodes.single.hasCondition, isTrue);
    expect(
      record.sentCycleGraph?.takenBranchByNode,
      const TakenBranches({'admin': 'true'}),
    );
  });

  test('empty payload stays empty, nothing invented', () {
    final record = DocumentRecordDto.fromPayload(const PayloadDto.empty());
    expect(record.status, isNull);
    expect(record.isInReview, isFalse);
    expect(record.workflowSteps, isEmpty);
    expect(record.workflowStepCount, 0);
    expect(record.payloadValues, isEmpty);
    expect(record.sentCycleGraph, isNull);
    expect(record, const DocumentRecordDto());
  });

  test('a sent canvas with no nodes synthesises instead', () {
    final record = DocumentRecordDto.fromPayload(
      const PayloadDto({
        'cycleGraph': {'nodes': <dynamic>[], 'edges': <dynamic>[]},
      }),
    );
    expect(record.sentCycleGraph, isNull);
  });

  test('blocker holders sent empty stay empty, not pending', () {
    final record = DocumentRecordDto.fromPayload(
      const PayloadDto({
        'blocker': {'holders': <dynamic>[]},
        'pendingHolders': [
          {'name': 'Omar'},
        ],
      }),
    );
    expect(record.blockerHolders, isEmpty);
    expect(record.pendingHolders, hasLength(1));
  });

  test('list rows parse into document records', () {
    final records = [
      _payload(),
      const PayloadDto.empty(),
    ].map(DocumentRecordDto.fromPayload).toList();
    expect(records, hasLength(2));
    expect(records.first.summary, 'Parts');
    expect(records.last.status, isNull);
  });

  test('wire round trip gives an equal record', () {
    final record = DocumentRecordDto.fromPayload(_payload());
    final reread = DocumentRecordDto.fromPayload(
      PayloadDto.fromDynamic(record.toJson()),
    );
    expect(reread, record);
    expect(reread.hashCode, record.hashCode);
    expect(reread.workflowStepCount, 3);
  });

  test('copyWith patches only the optimistic decision facts', () {
    final record = DocumentRecordDto.fromPayload(_payload());
    final patched = record.copyWith(
      actions: record.actions.withoutDecision(),
      quorum: record.quorum.copyWith(approved: 2),
      status: 'RETURNED',
      clearCurrentStep: true,
    );
    expect(patched.actions.approve, isFalse);
    expect(patched.actions.returnDocument, isFalse);
    expect(patched.actions.forward, isTrue);
    expect(patched.quorum.approved, 2);
    expect(patched.status, 'RETURNED');
    expect(patched.currentStep, isNull);
    expect(patched.summary, record.summary);
    expect(record.actions.approve, isTrue);
    expect(patched, isNot(record));
  });
}
