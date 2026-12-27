import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('AccessViewDto', () {
    test('users and labelled options parse from the loaded data', () {
      final dto = AccessViewDto.fromData(
        const AccessData(
          PayloadDto({
            'items': [
              {
                'id': 'u5',
                'fullName': 'New Nadia',
                'email': 'nadia@example.com',
                'typeCodes': <String>[],
              },
            ],
          }),
          PayloadDto({
            'types': [
              {'code': 'CDV', 'nameEn': 'Cash Voucher', 'nameAr': 'سند صرف'},
            ],
            'sites': [
              {'id': 's1', 'code': 'F1', 'nameEn': 'Factory 1'},
            ],
            'departments': [
              {'id': 'd1', 'nameEn': 'Finance', 'nameAr': 'المالية'},
            ],
          }),
        ),
        isAr: false,
      );
      expect(dto.isEmpty, isFalse);
      expect(dto.users.single.fullName, 'New Nadia');
      expect(dto.users.single.hasTypes, isFalse);
      expect(dto.options.types.single.label, 'CDV · Cash Voucher');
      expect(dto.options.sites.single.id, 's1');
      expect(dto.options.departments.single.nameFor(false), 'Finance');
    });

    test('grant draft saves types, sites and department as chosen', () {
      final body = const AccessGrantDraft(
        typeCodes: {'CDV'},
        siteIds: {'s1'},
        departmentId: null,
      ).toPayload();
      expect(body.strings('typeCodes'), ['CDV']);
      expect(body.strings('siteIds'), ['s1']);
      // The key is sent as null so a cleared department clears server-side.
      expect(body.toJson().containsKey('departmentId'), isTrue);
      expect(body.string('departmentId'), isNull);
    });
  });
}
