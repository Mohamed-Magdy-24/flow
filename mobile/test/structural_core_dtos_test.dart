import 'dart:convert';

import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/my_activity_screen.dart';
import 'package:flow_mobile/core/widgets/person_picker_dto.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

const _t = Strings('en');

class _MemoryStore implements TokenStore {
  final values = <String, String>{};

  @override
  Future<String?> read(String key) async => values[key];

  @override
  Future<void> write(String key, String value) async => values[key] = value;

  @override
  Future<void> delete(String key) async => values.remove(key);
}

void main() {
  group('core DTOs and enums', () {
    test('push phase label and switch state stay together', () {
      expect(PushPhase.enabled.labelKey, 'push.status.enabled');
      expect(PushPhase.enabled.isOn, isTrue);
      expect(PushPhase.permissionDenied.isOn, isTrue);
      expect(PushPhase.disabled.isOn, isFalse);
      expect(PushPhase.unknown.isOn, isFalse);
    });

    test('person picker filters by query and sheet height clamps', () {
      final dto = PersonPickerDto.fromState(
        const ResourceLoaded([
          DirectoryPerson(id: '1', fullName: 'Mona Ali'),
          DirectoryPerson(id: '2', fullName: 'Omar Samy'),
        ]),
        query: 'mon',
        strings: _t,
      );
      expect(dto.phase, PersonPickerPhase.ready);
      expect(dto.rows.single.id, '1');
      expect(personSheetHeight(screenHeight: 900, keyboardHeight: 0), 460);
      expect(
        personSheetHeight(screenHeight: 500, keyboardHeight: 300),
        lessThan(200),
      );
      expect(personSheetHeight(screenHeight: 300, keyboardHeight: 400), 0);
    });

    test('my activity keeps unknown audit codes readable', () {
      final dto = MyActivityDto.fromState(
        ResourceLoaded([
          AuditEntry.fromPayload(
            const SettingsPayload(
              PayloadDto({
                'action': 'mystery_action',
                'entity': 'mystery_entity',
                'at': '2026-12-27T10:00:00Z',
              }),
            ),
          ),
        ]),
        strings: _t,
      );
      expect(dto.phase, MyActivityPhase.ready);
      expect(dto.rows.single.actionLabel, 'mystery_action');
      expect(dto.rows.single.metaLine, contains('2026-12-27'));
    });

    test('appearance enums fall back and reference keeps its ink', () {
      expect(FlowAppearance.fromWire('dark'), FlowAppearance.dark);
      expect(FlowAppearance.fromWire('mystery'), FlowAppearance.light);
      expect(FlowAccentChoice.fromWire('clay'), FlowAccentChoice.clay);
      expect(FlowAccentChoice.fromWire(null), FlowAccentChoice.steel);
      final reference = paletteForAppearance(
        FlowAppearance.reference,
        FlowAccentChoice.clay,
      );
      expect(reference.accent.toARGB32(), 0xFF0E4A50);
    });
  });

  group('api refusal decode', () {
    test(
      'a refused body reaches Failure with code, reasons and details',
      () async {
        final api = ApiClient(
          client: MockClient(
            (_) async => http.Response(
              jsonEncode({
                'error': {
                  'code': 'validation_failed',
                  'fields': {
                    'reason': 'amount_exceeds_budget',
                    'amount': '1200',
                  },
                },
              }),
              422,
            ),
          ),
          storage: _MemoryStore(),
        )..baseUrl = 'https://flow.test';

        await expectLater(
          api.getDto('/documents'),
          throwsA(
            isA<ApiException>().having(
              (error) => Failure.from(error),
              'failure',
              isA<RejectedFailure>()
                  .having(
                    (failure) => failure.code,
                    'code',
                    'validation_failed',
                  )
                  .having(
                    (failure) => failure.reasons,
                    'reasons',
                    contains('amount_exceeds_budget'),
                  )
                  .having(
                    (failure) => failure.details['amount'],
                    'amount detail',
                    '1200',
                  ),
            ),
          ),
        );
      },
    );
  });
}
