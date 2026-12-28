import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/imap_status_card.dart';
import 'package:flow_mobile/features/productivity/imap_status_cubit.dart';
import 'package:flow_mobile/features/productivity/productivity_tools.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries.dart';

class _FakeProductivity implements ProductivityRepository {
  _FakeProductivity(this.answer);

  final Future<ImapStatus> Function() answer;

  @override
  Future<ImapStatus> imapStatus() => answer();

  @override
  Future<bool> whatsAppConfigured() async => false;

  @override
  Future<bool> sendWhatsApp({
    required String phone,
    required String message,
    List<String> parameters = const [],
  }) async => false;

  @override
  Future<List<WhatsAppDelivery>> whatsAppDeliveries() async => const [];

  @override
  Future<EmailPaperResult> createPaperFromEmail(String rawEmail) async =>
      const EmailPaperResult(
        replayed: false,
        storedAttachments: 0,
        refusedAttachments: 0,
      );

  @override
  Future<DemoDataResult> demoDataStatus() async =>
      const DemoDataResult(demoDrafts: 0);

  @override
  Future<DemoDataResult> demoDataAction(
    String action, {
    required int knownDrafts,
  }) async => const DemoDataResult(demoDrafts: 0);

  @override
  Future<SetupAssistantView> setupAssistant() async =>
      const SetupAssistantView(steps: [], percentComplete: 100, ready: true);

  @override
  Future<List<int>> downloadReport(
    ReportKind kind,
    ReportFormat format,
  ) async => const [];
}

void main() {
  const polling = ImapStatus(
    configured: true,
    enabled: true,
    missing: [],
    pollSeconds: 45,
    lastPollAt: '2026-12-28T00:00:00.000Z',
    lastErrorCategory: 'auth',
    created: 2,
    replayed: 1,
    failed: 0,
    hasLastResult: true,
  );

  test('cubit starts hidden, then emits the server status (#55)', () async {
    final cubit = ImapStatusCubit(_FakeProductivity(() async => polling));
    expect(cubit.state, isNull);
    await expectLater(cubit.stream, emits(polling));
    await cubit.close();
  });

  test('a refused account stays hidden with no error (#55)', () async {
    final cubit = ImapStatusCubit(
      _FakeProductivity(() async => throw StateError('forbidden')),
    );
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state, isNull);
    await cubit.close();
  });

  test('card lines read in EN and AR with the same figures (#55)', () {
    final en = imapStatusLines(polling, const Strings('en'));
    final ar = imapStatusLines(polling, const Strings('ar'));
    expect(en, hasLength(4));
    expect(ar, hasLength(4));
    expect(en.first, contains('45'));
    expect(ar.first, contains('45'));
    // The last-problem line names the translated category, never the raw
    // string key (`imapError_auth`): Strings._arbKey camelCases the
    // caller's `imapError_<category>`, so the ARB keys must be camelCase
    // (`imapErrorAuth`) or the lookup misses and the key is drawn.
    expect(en.last, 'Last mailbox problem: the mailbox login was refused');
    expect(
      ar.last,
      'آخر مشكلة في صندوق البريد: رُفض تسجيل الدخول إلى صندوق البريد',
    );
    const missing = ImapStatus(
      configured: false,
      enabled: false,
      missing: ['EMAIL_IMAP_HOST'],
      pollSeconds: 60,
    );
    expect(
      imapStatusLines(missing, const Strings('en')).single,
      contains('EMAIL_IMAP_HOST'),
    );
  });

  test(
    'every mailbox problem category reads as a sentence, not a key (#55)',
    () {
      // The server's whole category union, multi-word ones included:
      // `sender_unknown` must reach `imapErrorSenderUnknown`, not draw raw.
      const categories = [
        'connect',
        'tls',
        'auth',
        'mailbox',
        'protocol',
        'timeout',
        'oversize',
        'unreadable',
        'sender_unknown',
        'sender_unverified',
        'sender_mismatch',
        'missing_type',
        'missing_site',
        'refused',
        'mark_seen',
        'unknown',
      ];
      for (final category in categories) {
        final status = ImapStatus(
          configured: true,
          enabled: true,
          missing: const [],
          pollSeconds: 45,
          lastErrorCategory: category,
        );
        for (final code in ['en', 'ar']) {
          final line = imapStatusLines(status, Strings(code)).last;
          expect(
            line,
            isNot(contains('imapError')),
            reason: '$code/$category drew the raw key: $line',
          );
          expect(
            line,
            isNot(contains('{category}')),
            reason: '$code/$category',
          );
        }
      }
    },
  );
}
