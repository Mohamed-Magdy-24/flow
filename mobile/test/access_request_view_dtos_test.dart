import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/data/dtos/access_request_dto.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/access_requests_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/request_access_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_inbox_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_options_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _t = Strings('en');

AccessOptions _options() => AccessOptions(
  roles: const ['dept_manager'],
  types: [
    AccessTypeOption.fromPayload(
      const PayloadDto({'code': 'PCV', 'nameEn': 'Payment', 'nameAr': 'دفع'}),
    ),
  ],
  sites: [
    SiteDto.fromJson(
      const PayloadDto({'id': 's1', 'code': 'BNF', 'nameEn': 'Beni Suef'}),
    ),
  ],
  capabilities: [
    AccessCapabilityOption.fromPayload(
      const PayloadDto({'key': 'archive.upload'}),
    ),
  ],
);

AccessRequest _request(String status) => accessRequestFromPayload(
  PayloadDto({
    'id': 'r1',
    'status': status,
    'reason': 'need it',
    'roleCodes': ['dept_manager'],
    'typeCodes': ['PCV'],
    'siteIds': ['s1'],
    'capabilityKeys': ['archive.upload'],
    'requester': {
      'fullName': 'Mona',
      'publicId': 'U-1',
      'jobTitle': 'Accountant',
      'email': 'mona@example.com',
      'roleCodes': ['standard_user'],
      'typeCodes': ['CDV'],
      'siteCodes': ['BNF'],
    },
  }),
);

void main() {
  group('access request DTOs', () {
    test('row labels, needsTop and unknown status', () {
      final labels = AccessOptionsViewDto(options: _options(), strings: _t);
      final row = AccessRequestRowDto.fromRequest(
        _request('pending'),
        labels: labels,
        canGrantRoles: false,
      );
      expect(row.isPending, isTrue);
      expect(row.needsTop, isTrue);
      expect(row.requesterLine, 'Mona · U-1');
      expect(row.askedLabels, contains('BNF'));
      expect(row.currentLabels, isNotEmpty);
      final unknown = AccessStatusViewDto.fromStatus('expired', strings: _t);
      expect(unknown.label, 'expired');
      expect(unknown.tone, Tone.neutral);
    });

    test('inbox and my-requests split pending from history', () {
      final inbox = ApprovalInboxViewDto.fromState(
        ResourceLoaded(
          ApprovalInbox(
            [_request('pending'), _request('approved')],
            _options(),
            true,
          ),
        ),
        strings: _t,
      );
      expect(inbox.pending.single.needsTop, isFalse);
      expect(inbox.history, hasLength(1));
      final mine = MyRequestsViewDto.fromState(
        ResourceLoaded(MyRequests([_request('rejected')], _options())),
        strings: _t,
      );
      expect(mine.pending, isNull);
      expect(mine.history.single.status.label, _t('req.rejected'));
    });

    test('ask form hides what is already held; edit caps are real keys', () {
      final me = MeAccount.fromPayload(
        const PayloadDto({
          'roles': ['dept_manager'],
          'typeCodes': ['PCV'],
          'sites': [
            {'id': 's1'},
          ],
        }),
      );
      final ask = AskFormViewDto.fromOptions(_options(), me: me, strings: _t);
      expect(ask.roleItems, isEmpty);
      expect(ask.typeItems, isEmpty);
      expect(ask.siteItems, isEmpty);
      expect(ask.capabilityItems.single.key, 'archive.upload');
      final edit = EditGrantViewDto.fromRequest(
        _request('pending'),
        options: _options(),
        canRoles: true,
        strings: _t,
      );
      expect(edit.showCapabilities, isTrue);
      expect(edit.capabilityItems.single.key, 'archive.upload');
    });
  });
}
