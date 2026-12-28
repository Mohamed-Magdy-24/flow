import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flutter_test/flutter_test.dart';

/// The notice branches the DTO tests did not reach: the smart stage
/// sentence (#23), the privilege-change events (emitted and muteable on
/// the server, previously unrenderable and unmuteable here), quiet-hours
/// snooze reading, and the snack-bar notice cubit's serial/args/failure.
const _en = Strings('en');
const _ar = Strings('ar');

ShellNotificationDto _note(String event, Map<String, Object?> payload) =>
    ShellNotificationDto.fromPayload(
      PayloadDto({'id': 'n1', 'event': event, 'payload': payload}),
    );

void main() {
  group('smart stage notice', () {
    test('names the paper, summary and stage x/y', () {
      final text = _note('awaiting_action', {
        'typeCode': 'CDV',
        'number': 'CDV-9',
        'summary': 'Office rent',
        'step': 2,
        'totalSteps': 5,
      }).text(_en);
      expect(text, contains('CDV-9'));
      expect(text, contains('Office rent'));
      expect(text, contains('2 / 5'));
    });

    test('without a total, the summary still shows and no stage is invented',
        () {
      final text = _note('awaiting_action', {
        'typeCode': 'CDV',
        'number': 'CDV-9',
        'summary': 'Office rent',
        'step': 2,
      }).text(_en);
      expect(text, contains('Office rent'));
      expect(text, isNot(contains('/')));
    });

    test('without a summary, the plain sentence stands alone', () {
      final text = _note('awaiting_action', {'typeCode': 'CDV'}).text(_en);
      expect(text, isNot(contains('—')));
      expect(text, isNotEmpty);
    });
  });

  group('privilege-change notices', () {
    const events = [
      'privilege_change_submitted',
      'privilege_change_approved',
      'privilege_change_rejected',
      'privilege_change_cancelled',
      'privilege_change_conflict',
    ];

    test('every event renders a sentence in both languages, never a key', () {
      for (final event in events) {
        final en = _note(event, {'requestId': 'r1'}).text(_en);
        expect(en, contains('privilege change'), reason: event);
        final ar = _note(event, {'requestId': 'r1'}).text(_ar);
        expect(ar, contains('صلاحية'), reason: event);
      }
    });

    test('every event has a mute row with a real label', () {
      final prefs = NotificationPrefsDto.fromMuted(
        {'privilege_change_submitted'},
        strings: _en,
      );
      for (final event in events) {
        final row = prefs.rows.firstWhere((r) => r.event.wire == event);
        expect(row.label, isNot(contains('notifprefs')), reason: event);
        expect(row.label, isNotEmpty, reason: event);
      }
      final submitted = prefs.rows.firstWhere(
        (r) => r.event.wire == 'privilege_change_submitted',
      );
      expect(submitted.enabled, isFalse);
    });
  });

  group('quiet hours DTO', () {
    QuietHoursDto dto(String? snoozedUntil) => QuietHoursDto.fromPayload(
          SettingsPayload(PayloadDto({
            'enabled': true,
            'startMinute': 1320,
            'endMinute': 420,
            'snoozedUntil': snoozedUntil,
          })),
        );

    test('snoozed only while the moment is still ahead', () {
      final now = DateTime.utc(2026, 12, 28, 12);
      expect(dto('2026-12-28T13:00:00Z').snoozedAt(now), isTrue);
      expect(dto('2026-12-28T12:00:00Z').snoozedAt(now), isFalse);
      expect(dto('2026-12-28T11:00:00Z').snoozedAt(now), isFalse);
      expect(dto(null).snoozedAt(now), isFalse);
      expect(dto('not-a-date').snoozedAt(now), isFalse);
    });

    test('minutes print as a padded clock time', () {
      final q = dto(null);
      expect(q.timeLabel(0), '00:00');
      expect(q.timeLabel(1320), '22:00');
      expect(q.timeLabel(425), '07:05');
      expect(q.startMinute, 1320);
      expect(q.enabled, isTrue);
    });
  });

  group('notice cubit', () {
    test('equal messages in a row are distinct events, args are filled', () {
      final cubit = NoticeCubit();
      cubit.show('notifprefs.on');
      final first = cubit.state!;
      cubit.show('notifprefs.on');
      expect(cubit.state!.serial, first.serial + 1);
      cubit.show('chatMentioned', args: {'names': 'Sara'});
      expect(cubit.state!.sentence(_en), contains('Sara'));
      expect(cubit.state!.sentence(_en), isNot(contains('{names}')));
    });

    test('a failure notice carries the failure sentence, not a raw key', () {
      final cubit = NoticeCubit();
      cubit.fail(Exception('socket gone'));
      final sentence = cubit.state!.sentence(_en);
      expect(sentence, isNotEmpty);
      expect(sentence, isNot(cubit.state!.messageKey));
    });
  });
}
