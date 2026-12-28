import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/data/dtos/access_request_dto.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request_grant.dart';
import 'package:flutter_test/flutter_test.dart';

AccessRequest _request() => accessRequestFromPayload(
  PayloadDto({
    'id': 'r1',
    'roleCodes': ['dept_manager'],
    'typeCodes': ['PCV'],
    'siteIds': ['s2'],
    'capabilityKeys': ['archive.upload'],
    'requester': {
      'roleCodes': ['standard_user'],
      'typeCodes': ['CDV'],
      'siteIds': ['s1'],
    },
  }),
);

void main() {
  group('AccessRequestGrant.prefill', () {
    test('without role rights: current roles only, empty capabilities', () {
      final grant = AccessRequestGrant.prefill(
        _request(),
        canGrantRoles: false,
      );
      expect(grant.roleCodes, {'standard_user'});
      expect(grant.capabilityKeys, isEmpty);
      expect(grant.typeCodes, {'CDV', 'PCV'});
      expect(grant.siteIds, {'s1', 's2'});
      final decision = grant.decision()!;
      expect(decision.roleCodes, ['standard_user']);
      expect(decision.typeCodes, containsAll(['CDV', 'PCV']));
      expect(decision.siteIds, containsAll(['s1', 's2']));
      expect(decision.capabilityKeys, isEmpty);
      expect(decision.note, isNull);
    });

    test('with role rights: current plus asked-for grants', () {
      final grant = AccessRequestGrant.prefill(_request(), canGrantRoles: true);
      expect(grant.roleCodes, {'standard_user', 'dept_manager'});
      expect(grant.capabilityKeys, {'archive.upload'});
    });

    test('never sends empty roles: cleared selection keeps current roles', () {
      final grant = AccessRequestGrant.prefill(_request(), canGrantRoles: true)
        ..roleCodes.clear();
      expect(grant.decision()!.roleCodes, ['standard_user']);
    });

    test('no roles at all cannot be submitted', () {
      final grant = AccessRequestGrant(
        currentRoles: const [],
        roleCodes: {},
        typeCodes: {},
        siteIds: {},
        capabilityKeys: {},
      );
      expect(grant.canSubmit, isFalse);
      expect(grant.decision(), isNull);
    });
  });

  test('unknown status is not pending', () {
    expect(AccessRequestStatus.parse('pending'), AccessRequestStatus.pending);
    expect(
      AccessRequestStatus.parse('cancelled'),
      AccessRequestStatus.cancelled,
    );
    expect(AccessRequestStatus.parse('expired'), AccessRequestStatus.unknown);
    expect(AccessRequestStatus.parse(null), AccessRequestStatus.unknown);
    expect(AccessRequestStatus.parse(''), AccessRequestStatus.unknown);
  });
}
