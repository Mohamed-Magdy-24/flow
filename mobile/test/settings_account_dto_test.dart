import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _en = Strings('en');
const _ar = Strings('ar');

void main() {
  group('account DTOs', () {
    test('profile, initial, chips and draft decisions', () {
      final profile = AccountProfileDto.fromPayload(
        const PayloadDto({
          'fullName': 'Magdy',
          'jobTitle': 'CTO',
          'phone': '0100',
          'publicId': 'FL-1',
          'email': 'm@example.invalid',
          'hasAvatar': true,
          'roles': ['cfo'],
          'typeCodes': ['CDV'],
          'sites': [
            {'code': 'BNF'},
            {'nameEn': 'South'},
          ],
        }),
      );
      expect(profile.initial, 'M');
      expect(profile.siteCodes, ['BNF', 'South']);
      expect(profile.roleLabels(_en), [_en('roles.cfo')]);

      const same = ProfileDraftDto(name: ' Magdy ', job: 'CTO', phone: '0100');
      expect(same.validName, isTrue);
      expect(same.isDirtyVs(profile), isFalse);
      const changed = ProfileDraftDto(name: 'Magdy', job: 'CEO', phone: '0100');
      expect(changed.isDirtyVs(profile), isTrue);

      const password = PasswordDraftDto(
        current: 'old',
        next: 'longenough',
        confirm: 'different',
      );
      expect(password.canChange, isFalse);
      expect(password.mismatch, isTrue);
    });

    test('session labels keep both current readings', () {
      final session = AccountSessionDto.fromPayload(
        const PayloadDto({
          'id': 'x',
          'current': true,
          'startedAt': '2026-12-27T09:00:00',
          'lastActiveAt': 'bad',
        }),
        strings: _en,
      );
      expect(session.current, isTrue);
      expect(session.titleLabel(_en), _en('account.thisDevice'));
      expect(session.lastActiveLabel, '-');
    });
  });

  group('delegation DTOs', () {
    test('active window decided at now, arrow mirrors in Arabic', () {
      final now = DateTime(2026, 12, 27, 12);
      final delegation = DelegationDto.fromPayload(
        const PayloadDto({
          'id': 'd1',
          'delegatorName': 'A',
          'delegateName': 'B',
          'startsAt': '2026-12-27T09:00:00',
          'endsAt': '2026-12-27T18:00:00',
        }),
        now: now,
        strings: _en,
      );
      expect(delegation.active, isTrue);
      expect(delegation.arrowFor(_en), ' → ');
      expect(delegation.arrowFor(_ar), ' ← ');
      final later = DelegationDto.fromPayload(
        const PayloadDto({
          'startsAt': '2026-12-28T09:00:00',
          'endsAt': '2026-12-28T18:00:00',
        }),
        now: now,
        strings: _en,
      );
      expect(later.active, isFalse);
    });

    test('draft validity and people from both lists', () {
      final draft = DelegationDraftDto(
        delegateId: 'u2',
        delegatorId: null,
        start: DateTime(2026, 12, 27, 9),
        end: DateTime(2026, 12, 27, 8),
      );
      expect(draft.valid, isFalse);
      expect(draft.startLabel(_en), isNot('-'));
      expect(
        DelegationPersonDto.fromContact(
          const PayloadDto({'id': 'u2', 'full_name': 'Bee'}),
        ).name,
        'Bee',
      );
      expect(
        DelegationPersonDto.fromUser(
          const PayloadDto({'id': 'u3', 'fullName': 'Cee'}),
        ).name,
        'Cee',
      );
    });
  });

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
        items: const [
          PayloadDto({'id': 'a', 'label': 'Mine', 'active': true}),
          PayloadDto({'id': 'b'}),
        ],
        images: const {
          'a': [1, 2, 3],
        },
      );
      final items = SignatureItemDto.listFromState(state, strings: _en);
      expect(items.first.active, isTrue);
      expect(items.first.image, [1, 2, 3]);
      expect(items.first.statusLabel(_en), _en('account.signatureOnFile'));
      expect(items.last.label, _en('account.signatureTitle'));
      expect(items.last.hasId, isTrue);
      expect(items.last.replaceTitle(_en), contains(''));
    });
  });
}
