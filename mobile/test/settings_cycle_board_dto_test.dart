import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

void main() {
  const strings = Strings('en');

  group('CycleBoardDto', () {
    const canvas = SettingsPayload(
      PayloadDto({
        'id': 'c1',
        'docTypeCode': 'CDV',
        'nodes': [
          {'id': 'end', 'kind': 'end', 'label': 'canvas.done'},
          {
            'id': 'n2',
            'kind': 'approval',
            'stepNo': 2,
            'ownerRole': 'cfo',
            'config': {'actionKind': 'approve', 'returnTo': 'creator'},
          },
          {
            'id': 'n1',
            'kind': 'approval',
            'stepNo': 1,
            'ownerName': 'Nadia',
            'config': {
              'actionKind': 'receive_and_approve',
              'returnTo': 'accounts_admin',
              'requiresSignature': true,
            },
            'condition': {'field': 'amount', 'op': '>', 'value': '1000'},
          },
        ],
        'edges': [
          {'from': 'n1', 'branch': 'true', 'to': 'n2'},
          {'from': 'n1', 'branch': 'false', 'to': 'end'},
        ],
      }),
    );

    test('the cycle running the type is found by code or prefix', () {
      expect(
        CycleBoardDto.fromCycles([
          CycleCanvasDto.fromPayload(canvas),
        ], typeCode: 'CDV')!.id,
        'c1',
      );
      expect(
        CycleBoardDto.fromCycles([
          CycleCanvasDto.fromPayload(
            SettingsPayload(
              const PayloadDto({
                'id': 'c2',
                'code': 'INV_main',
                'nodes': <Map<String, Object?>>[],
              }),
            ),
          ),
        ], typeCode: 'INV')!.id,
        'c2',
      );
      expect(
        CycleBoardDto.fromCycles([
          CycleCanvasDto.fromPayload(canvas),
        ], typeCode: 'PR'),
        isNull,
      );
    });

    test('stages sort, wiring drops out, branches resolve their targets', () {
      final board = CycleBoardDto.fromCanvas(canvas);
      expect(board.stages.map((stage) => stage.stepNo), [1, 2]);
      final first = board.stages.first;
      expect(first.headingFor(strings), contains('Nadia'));
      expect(first.requiresSignature, isTrue);
      expect(first.showsBranches, isTrue);
      expect(
        first.branches.first.lineFor(strings, isSubflow: false),
        contains(strings('common.step').replaceAll('{step}', '2')),
      );
      expect(
        first.branches.last.lineFor(strings, isSubflow: false),
        contains(strings('canvas.done')),
      );
      expect(first.condition!.lineFor(strings), contains('1000'));
      expect(board.stages.last.showsBranches, isFalse);
    });

    test('a subflow stage names its type and shows its branches', () {
      final board = CycleBoardDto.fromCanvas(
        SettingsPayload(
          const PayloadDto({
            'id': 'c3',
            'nodes': [
              {
                'id': 's1',
                'kind': 'subflow',
                'stepNo': 1,
                'config': {'subflowTypeCode': 'PR'},
              },
            ],
            'edges': <Map<String, Object?>>[],
          }),
        ),
      );
      final stage = board.stages.single;
      expect(stage.isSubflow, isTrue);
      expect(stage.holderLabel(strings), contains('@'));
      expect(stage.holderLabel(strings), contains('PR'));
      expect(
        stage.branches.first.lineFor(strings, isSubflow: true),
        contains(strings('canvasBranchNone')),
      );
    });

    test('versions roll back only while published', () {
      final versions = CycleVersionDto.listFromPayload(
        SettingsPayload(
          const PayloadDto({
            'items': [
              {'version': 3, 'state': 'published'},
              {'version': 4, 'state': 'draft'},
            ],
          }),
        ),
      );
      expect(versions.first.isPublished, isTrue);
      expect(versions.first.label, 'v3 published');
      expect(versions.last.isPublished, isFalse);
    });
  });
}
