import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_page_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_record_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph.dart';

void main() {
  const t = Strings('en');

  test('page DTO aggregates the loaded detail once', () {
    final detail = DocumentDetail(
      DocumentRecordDto.fromPayload(
        const PayloadDto({
          'number': 'PR-7',
          'status': 'IN_REVIEW',
          'summary': 'Parts',
          'actions': {'approve': true},
          'workflowSteps': [
            {'stepNo': 1, 'roleCode': 'cfo'},
          ],
          'currentStep': 1,
        }),
      ),
      null,
      null,
      false,
      DocumentCapabilitiesDto(upload: true),
      [],
      null,
    );
    final dto = DocumentPageDto.fromDetail(detail, t);
    expect(dto.header.number, 'PR-7');
    expect(dto.actions.approve, isTrue);
    expect(dto.capabilities.upload, isTrue);
    expect(dto.trail, isNull);
    expect(dto.showActionsCard, isFalse);
    expect(dto.board.graph.nodes, hasLength(2));
  });

  test('board DTO labels nodes and sub-lines from the document', () {
    final doc = DocumentRecordDto.fromPayload(
      const PayloadDto({
        'status': 'IN_REVIEW',
        'currentStep': 1,
        'revision': 1,
        'workflowSteps': [
          {'stepNo': 1, 'roleCode': 'cfo', 'assigneeName': 'Sara'},
        ],
        'pendingHolders': [
          {'name': 'Sara'},
        ],
        'steps': <dynamic>[],
      }),
    );
    final board = CycleGraphBoardDto.fromGraph(graphForDocument(doc), doc, t);
    expect(board.nodes.last.label, contains('Sara'));
    expect(board.nodes.last.subLine, contains('Sara'));
    expect(board.signature, contains('stage-1'));
  });
}
