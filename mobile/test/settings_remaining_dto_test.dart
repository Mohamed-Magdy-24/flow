import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/guide_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/guide_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/integration_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/audit_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/location_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

const _en = Strings('en');

void main() {
  group('LocationDto', () {
    test('prints code and name in the reader language, active by default', () {
      final location = LocationDto.fromSite(
        SiteDto.fromJson(
          const PayloadDto({
            'id': 's1',
            'code': 'BNF',
            'nameEn': 'North',
            'nameAr': 'الشمال',
            'address': 'Road 1',
          }),
        ),
      );
      expect(location.titleFor(false), 'BNF · North');
      expect(location.titleFor(true), 'BNF · الشمال');
      expect(location.active, isTrue);
      expect(location.hasAddress, isTrue);
    });

    test('only an explicit false is inactive; draft validity and payloads', () {
      expect(
        LocationDto.fromSite(
          SiteDto.fromJson(const PayloadDto({'active': false})),
        ).active,
        isFalse,
      );
      const draft = LocationDraftDto(
        code: ' bnf ',
        nameEn: ' North ',
        nameAr: 'الشمال',
        address: ' ',
        active: true,
        isNew: true,
      );
      expect(draft.valid, isFalse); // lowercase code, as before
      const good = LocationDraftDto(
        code: 'BNF',
        nameEn: 'North',
        nameAr: 'الشمال',
        address: '',
        active: false,
        isNew: true,
      );
      expect(good.valid, isTrue);
      expect(good.createPayload['code'], 'BNF');
      expect(good.createPayload.containsKey('address'), isFalse);
      expect(good.updatePayload['active'], isFalse);
    });
  });

  group('GuideViewDto', () {
    test('groups topics A-Z, names new grants, counts the tutorial', () {
      final me = MeAccount.fromPayload(
        const PayloadDto({
          'roles': ['standard_user'],
          'effective': <String, dynamic>{},
        }),
      );
      final view = GuideViewDto.fromState(
        GuideState(
          me: me,
          progress: const GuideProgress(doneSteps: {'standard_user:startHere'}),
          newGrants: const {'role:dept_manager', 'cap:archive'},
        ),
        strings: _en,
      );
      expect(view.roleLabels, [_en('roles.standard_user')]);
      expect(view.newGrantLabels.length, 2);
      expect(view.newGrantLabels.first, contains(_en('roles.dept_manager')));
      expect(view.groups, isNotEmpty);
      for (final group in view.groups) {
        for (final topic in group.topics) {
          expect(topic.title.substring(0, 1), group.letter);
        }
      }
      expect(view.tutorial.done, 1);
      expect(view.tutorial.total, greaterThan(1));
      expect(view.tutorial.complete, isFalse);
      final firstPath = view.tutorial.paths.single;
      expect(firstPath.steps.first.done, isTrue);
      expect(firstPath.steps[1].isNext, isTrue);
    });
  });

  group('integration DTOs', () {
    test('connection title, factory line and endpoints', () {
      final connection = IntegrationConnectionDto.fromPayload(
        SettingsPayload(
          const PayloadDto({
            'code': 'NAV',
            'nameEn': 'Navision',
            'enabled': true,
            'siteId': 's1',
            'siteNameEn': 'North',
            'endpoints': [
              {'url': 'https://example.invalid/hook'},
            ],
          }),
        ),
      );
      expect(connection.titleFor(false), 'NAV · Navision');
      expect(connection.titleFor(true), 'NAV · Navision');
      expect(connection.enabledTone, Tone.success);
      expect(connection.factoryLabel(_en), contains('North'));
      expect(connection.endpointUrls, ['https://example.invalid/hook']);
    });

    test('call state enum, unknown code kept, replay only mine+failed', () {
      final call = IntegrationCallDto.fromPayload(
        SettingsPayload(
          const PayloadDto({
            'id': 'c1',
            'direction': 'outbound',
            'event': 'document_created',
            'endpointUrl': 'https://example.invalid',
            'createdAt': '2026-12-27T10:00:00',
            'responseStatus': 500,
            'latencyMs': 42,
            'state': 'dead',
            'mine': true,
            'request': {'a': 1},
          }),
        ),
      );
      expect(call.state, IntegrationCallState.dead);
      expect(call.state.tone, Tone.danger);
      expect(call.canReplay, isTrue);
      expect(call.metaLabel(_en), contains('500'));
      expect(call.requestJson, contains('"a": 1'));

      final unknown = IntegrationCallDto.fromPayload(
        SettingsPayload(
          const PayloadDto({'state': 'mystery', 'direction': 'inbound'}),
        ),
      );
      expect(unknown.state, IntegrationCallState.unknown);
      expect(unknown.stateLabel(_en), 'mystery');
      expect(unknown.canReplay, isFalse);
      expect(unknown.eventLabel(_en), '-');
    });
  });

  group('AuditRowDto', () {
    test('localized title, system actor, unknown code kept', () {
      final row = AuditRowDto.fromEntry(
        AuditEntry.fromPayload(
          SettingsPayload(
            const PayloadDto({
              'action': 'mystery',
              'entity': 'document',
              'documentNumber': 'CDV-1',
              'at': '2026-12-27T09:00:05',
            }),
          ),
        ),
      );
      expect(row.titleFor(_en), startsWith('mystery · '));
      expect(row.actorLabelFor(_en), _en('audit.system'));
      expect(row.documentNumber, 'CDV-1');
      expect(row.whenLabelFor(_en), contains(':05'));
    });
  });
}
