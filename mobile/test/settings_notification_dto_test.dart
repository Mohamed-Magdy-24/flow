import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_state.dart';

const _en = Strings('en');

void main() {
  group('notification DTOs', () {
    test('every event listed once, muted means off', () {
      final prefs = NotificationPrefsDto.fromMuted({
        'approved',
        'automation_run_failed',
      }, strings: _en);
      expect(prefs.rows.length, NotificationEvent.values.length);
      final approved = prefs.rows.firstWhere(
        (row) => row.event == NotificationEvent.approved,
      );
      expect(approved.enabled, isFalse);
      expect(approved.stateLabel, _en('notifprefs.off'));
      expect(
        prefs.rows
            .firstWhere((row) => row.event == NotificationEvent.paid)
            .enabled,
        isTrue,
      );
    });

    test('push card switch, status and test visibility', () {
      final enabled = PushCardDto.fromState(
        const PushState(phase: PushPhase.enabled),
        strings: _en,
      );
      expect(enabled.on, isTrue);
      expect(enabled.showTest, isTrue);
      final denied = PushCardDto.fromState(
        const PushState(phase: PushPhase.permissionDenied, busy: true),
        strings: _en,
      );
      expect(denied.on, isTrue);
      expect(denied.showTest, isFalse);
      expect(denied.busy, isTrue);
      final disabled = PushCardDto.fromState(
        const PushState(phase: PushPhase.disabled),
        strings: _en,
      );
      expect(disabled.on, isFalse);
    });
  });

  group('SignatureItemDto', () {
    test('label fallback, active flag, image by row key', () {
      final state = SignatureState(
        loading: false,
        items: [
          SignatureItemDto.fromPayload(
            SettingsPayload(
              const PayloadDto({'id': 'a', 'label': 'Mine', 'active': true}),
            ),
          ),
          SignatureItemDto.fromPayload(
            SettingsPayload(const PayloadDto({'id': 'b'})),
          ),
        ],
        images: const SignatureImages({
          'a': [1, 2, 3],
        }),
      );
      final items = [
        for (final item in state.items) item.withImage(state.images[item.key]),
      ];
      expect(items.first.active, isTrue);
      expect(items.first.image, [1, 2, 3]);
      expect(items.first.statusLabel(_en), _en('account.signatureOnFile'));
      expect(items.last.labelFor(_en), _en('account.signatureTitle'));
      expect(items.last.hasId, isTrue);
      expect(items.last.replaceTitle(_en), contains(''));
    });
  });
}
