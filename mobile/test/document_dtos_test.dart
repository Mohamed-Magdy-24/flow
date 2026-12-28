import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_fields_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_links_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_timeline_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_trail_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

void main() {
  const t = Strings('en');

  test('actions and capabilities read only what the server sent', () {
    const doc = PayloadDto({
      'actions': {'forward': true, 'approve': true},
    });
    final actions = DocumentRecordDto.fromPayload(doc).actions;
    expect(actions.forward, isTrue);
    expect(actions.approve, isTrue);
    expect(actions.delete, isFalse);
    expect(actions.returnDocument, isFalse);

    final me = MeAccount.fromPayload(
      const PayloadDto({
        'effective': {
          'files.downloadBulk': true,
          'files.download': true,
          'security.breakGlass': true,
        },
      }),
    );
    final capabilities = DocumentCapabilitiesDto.fromMe(me);
    expect(capabilities.canDownloadAll, isTrue);
    expect(capabilities.breakGlass, isTrue);
    expect(capabilities.upload, isFalse);
  });

  test('fields keep type labels and stored option values', () {
    const doc = PayloadDto({
      'siteCode': 'BNF',
      'typeCode': 'PR',
      'fields': [
        {'key': 'reason', 'labelEn': 'Reason'},
        {'key': 'kind', 'labelKey': 'forms.kind'},
      ],
      'payload': {'reason': 'Spare parts', 'kind': 'urgent', 'extra': 3},
    });
    final dto = DocumentFieldsDto.fromDocument(
      DocumentRecordDto.fromPayload(doc),
      t,
    );
    expect(dto.rows.map((row) => row.label), contains('Reason'));
    expect(
      dto.rows.firstWhere((row) => row.label == 'Reason').value,
      'Spare parts',
    );
    expect(dto.rows.last.value, '3');
  });

  test('status list marks the current status and names stages', () {
    const doc = PayloadDto({
      'statuses': [
        {'code': 'DRAFT', 'nameEn': 'Draft'},
        {'code': 'stage-2', 'kind': 'stage', 'stepNo': 2},
      ],
      'currentStatus': {'code': 'stage-2'},
    });
    final dto = DocumentStatusListDto.fromDocument(
      DocumentRecordDto.fromPayload(doc),
      t,
    );
    expect(dto.statuses.first.current, isFalse);
    expect(dto.statuses.last.current, isTrue);
    expect(dto.statuses.last.label, contains('2'));
    expect(
      DocumentStatusListDto.fromDocument(const DocumentRecordDto(), t).isEmpty,
      isTrue,
    );
  });

  test('links parse both directions and skip malformed rows', () {
    const links = PayloadDto({
      'parents': [
        {
          'parentId': 'p1',
          'parentNumber': 'PR-1',
          'parentNavCode': 'NAV-9',
          'parentSummary': 'Parent',
          'parentStatus': 'APPROVED',
          'required': true,
        },
        'junk',
      ],
      'children': <dynamic>[],
    });
    final dto = DocumentLinksDto.fromPayload(links);
    expect(dto.parents, hasLength(1));
    expect(dto.parents.single.id, 'p1');
    expect(dto.parents.single.required, isTrue);
    expect(dto.parents.single.navCodeLabel, contains('NAV-9'));
    expect(dto.hasBoth, isFalse);
    expect(const DocumentLinksDto.empty().isEmpty, isTrue);
  });

  test('trail lines name kind, stage and actor', () {
    final dto = DocumentTrailDto(
      const [
        PayloadDto({'kind': 'handed_over', 'step': 2, 'actor': 'Mona'}),
        PayloadDto({'kind': 'mystery'}),
      ].map(DocumentTrailEntryDto.fromPayload).toList(),
    );
    expect(dto.lines(t).first, contains('2'));
    expect(dto.lines(t).first, contains('Mona'));
    expect(dto.lines(t).last, 'mystery');
  });

  test('progress falls back to stages and holders, never inventing', () {
    const doc = PayloadDto({
      'status': 'IN_REVIEW',
      'currentStep': 2,
      'workflowSteps': [
        <String, dynamic>{},
        <String, dynamic>{},
        <String, dynamic>{},
      ],
      'pendingHolders': [
        {'id': 'u1', 'name': 'Mona Admin', 'hasAvatar': true},
      ],
    });
    final dto = PaperProgressDto.fromDocument(
      DocumentRecordDto.fromPayload(doc),
    );
    expect(dto.stage, 2);
    expect(dto.total, 3);
    expect(dto.percent, 33);
    expect(dto.holders.single.initials, 'MA');
    expect(dto.holders.single.canLoadPhoto, isTrue);
    expect(
      PaperProgressDto.fromDocument(const DocumentRecordDto()).isEmpty,
      isTrue,
    );
  });

  test('timeline rows carry their role label', () {
    const doc = PayloadDto({
      'status': 'IN_REVIEW',
      'currentStep': 2,
      'revision': 1,
      'workflowSteps': [
        {'stepNo': 1, 'assigneeName': 'Mona'},
        {'stepNo': 2, 'actionKind': 'subflow', 'subflowTypeCode': 'PO'},
      ],
      'steps': [
        {'step_no': 1, 'revision': 1, 'decision': 'approved'},
      ],
      'pendingHolders': [
        {'name': 'Omar'},
      ],
    });
    final dto = DocumentTimelineDto.fromDocument(
      DocumentRecordDto.fromPayload(doc),
      t,
    );
    expect(dto.rows, hasLength(2));
    expect(dto.rows.first.roleLabel, contains('Mona'));
    expect(dto.rows.last.roleLabel, contains('PO'));
  });
}
