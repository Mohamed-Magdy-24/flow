import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_actions_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_signer_dto.dart';
import 'package:flow_mobile/features/settings/domain/entities/guide_roles.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

void main() {
  group('MeAccount', () {
    test('parses once and keeps each effective reading exact', () {
      final me = MeAccount.fromPayload(
        const PayloadDto({
          'id': 'u1',
          'fullName': 'Nadia',
          'theme': 'dark',
          'accent': 'teal',
          'roles': ['dept_manager'],
          'typeCodes': ['CDV'],
          'sites': [
            {'id': 's1', 'code': 'BNF', 'nameEn': 'North'},
          ],
          'effective': {
            'manageSites': true,
            'users.suspend': 'true',
            'communication.dm': false,
          },
          'catalog': {
            'roles': ['standard_user'],
            'capabilities': [
              {
                'key': 'archive',
                'area': 'archive',
                'everyone': false,
                'roles': ['dept_manager'],
                'enforced': true,
              },
            ],
          },
        }),
      );
      expect(me.granted('manageSites'), isTrue);
      // Granted is literal-true only; the users screen boolean is looser.
      expect(me.granted('users.suspend'), isFalse);
      expect(me.boolean('users.suspend'), isTrue);
      expect(me.notDenied('communication.dm'), isFalse);
      expect(me.notDenied('absent'), isTrue);
      expect(me.grants, {'role:dept_manager', 'cap:manageSites'});
      expect(me.newGrants(null), isEmpty);
      expect(me.catalogCapabilities.single.key, 'archive');
      expect(me.roles, ['dept_manager']);
      expect(me.catalogRoles, ['standard_user']);
      expect(me.hasCatalogRoles, isTrue);
      // No roleDetails were sent, so none are invented.
      expect(me.hasCatalogRoleDetails, isFalse);
      expect(me.onboardingDone, isFalse);
      expect(me.theme, 'dark');
      expect(me.accent, 'teal');
      // Absent appearance choices stay null, never invented.
      expect(MeAccount.fromPayload(const PayloadDto.empty()).theme, isNull);
      expect(MeAccount.fromPayload(const PayloadDto.empty()).accent, isNull);
    });
  });

  group('GuideRoles and typed me readings', () {
    test('guide roles parse once; absent lists stay empty', () {
      final guides = GuideRoles.fromPayload(
        const PayloadDto({
          'pendingGuideRoles': ['dept_manager'],
          'guideSeenRoles': ['standard_user'],
        }),
      );
      expect(guides.pending, ['dept_manager']);
      expect(guides.seen, ['standard_user']);
      expect(GuideRoles.fromPayload(const PayloadDto.empty()).pending, isEmpty);
    });

    test('capabilities and signer read the typed account exactly', () {
      final me = MeAccount.fromPayload(
        const PayloadDto({
          'fullName': 'Nadia',
          'publicId': 'F-7',
          'effective': {'tracking': 'true', 'files.download': 1},
        }),
      );
      final caps = DocumentCapabilitiesDto.fromMe(me);
      expect(caps.tracking, isTrue);
      expect(caps.download, isTrue);
      expect(caps.forward, isFalse);
      final signer = DocumentSignerDto.fromMe(me);
      expect(signer.name, 'Nadia');
      expect(signer.publicId, 'F-7');
    });
  });

  group('DocTypeDefinitionDto', () {
    test('placements and statuses round-trip through a save', () {
      final definition = DocTypeDefinitionDto.fromPayload(
        SettingsPayload(
          const PayloadDto({
            'id': 't1',
            'code': 'CDV',
            'statuses': [
              {'code': 'DRAFT', 'nameEn': 'Draft', 'nameAr': 'مسودة'},
            ],
            'signaturePlacements': [
              {
                'subjectKind': 'role',
                'roleCode': 'cfo',
                'userId': null,
                'anchor': 'footer',
              },
            ],
          }),
        ),
      );
      expect(definition.approvalFields, isNull);
      expect(definition.statuses.single.toJson()['code'], 'DRAFT');
      expect(definition.signaturePlacements.single.toJson(), {
        'subjectKind': 'role',
        'roleCode': 'cfo',
        'userId': null,
        'anchor': 'footer',
      });
    });
  });

  group('QuietHoursDto', () {
    test('absent minutes stay null and snooze reads the stamp', () {
      final quiet = QuietHoursDto.fromPayload(
        SettingsPayload(
          const PayloadDto({'enabled': true, 'snoozedUntil': '2999-01-01'}),
        ),
      );
      expect(quiet.enabled, isTrue);
      expect(quiet.startMinute, isNull);
      expect(quiet.snoozedAt(DateTime(2026)), isTrue);
      expect(quiet.timeLabel(1320), '22:00');
    });
  });
}
