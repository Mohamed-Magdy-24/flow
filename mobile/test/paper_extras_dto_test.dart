import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_stage_dto.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('extras parse follow, words and QR modules', () {
    final dto = PaperExtrasDto.fromPayload(
      PayloadDto.fromDynamic({
        'following': true,
        'followerCount': 3,
        'amountWords': {'ar': 'فقط ألف لا غير', 'en': 'one thousand only'},
        'qr': {
          'link': 'https://flow/documents/x',
          'modules': ['101', '010'],
          'number': 'CDV-1',
        },
      }),
    );
    expect(dto.following, isTrue);
    expect(dto.followerCount, 3);
    expect(dto.wordsFor(true), 'فقط ألف لا غير');
    expect(dto.wordsFor(false), 'one thousand only');
    expect(dto.qrModules, ['101', '010']);
    expect(dto.number, 'CDV-1');
  });

  test('a masked amount carries no words', () {
    final dto = PaperExtrasDto.fromPayload(
      PayloadDto.fromDynamic({'following': false, 'amountWords': null}),
    );
    expect(dto.wordsFor(true), isNull);
    expect(dto.qrModules, isEmpty);
  });

  test('recurring rules parse from the list payload', () {
    final rules = PayloadDto.fromDynamic({
      'items': [
        {
          'id': 'r1',
          'summary': 'Rent',
          'cadence': 'monthly',
          'active': true,
          'nextRunAt': '2027-01-27T00:00:00Z',
          'typeNameEn': 'Payment',
          'typeNameAr': 'دفع',
        },
      ],
    }).list('items').map(RecurringPaperDto.fromPayload).toList();
    expect(rules.single.cadence, 'monthly');
    expect(rules.single.typeNameFor(true), 'دفع');
  });

  test('node comments ride in the stage config', () {
    final stage = CycleStageDto.fromNode(
      CycleNodeDto.fromPayload(
        SettingsPayload(
          PayloadDto.fromDynamic({
            'id': 'n1',
            'kind': 'approval',
            'stepNo': 1,
            'ownerRole': 'cfo',
            'config': {
              'comments': [
                {'authorName': 'Magdy', 'body': 'Bank letter here'},
                {'authorName': 'Nobody', 'body': ''},
              ],
            },
          }),
        ),
      ),
      edges: const [],
      byId: const CycleNodeIndex(),
    );
    expect(stage.comments, ['Magdy: Bank letter here']);
  });
}
