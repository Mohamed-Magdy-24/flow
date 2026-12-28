import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/productivity_tools.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries_cubit.dart';

class _FakeProductivity implements ProductivityRepository {
  _FakeProductivity(this.answer);

  final Future<List<WhatsAppDelivery>> Function() answer;

  @override
  Future<List<WhatsAppDelivery>> whatsAppDeliveries() => answer();

  @override
  Future<bool> whatsAppConfigured() async => false;

  @override
  Future<bool> sendWhatsApp({
    required String phone,
    required String message,
    List<String> parameters = const [],
  }) async => false;

  @override
  Future<EmailPaperResult> createPaperFromEmail(String rawEmail) async =>
      const EmailPaperResult(
        replayed: false,
        storedAttachments: 0,
        refusedAttachments: 0,
      );

  @override
  Future<ImapStatus> imapStatus() async => throw UnimplementedError();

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
  final payload = PayloadDto.fromDynamic({
    'items': [
      {
        'id': 'd1',
        'status': 'failed',
        'recipientMasked': '•••1234',
        'senderName': 'Magdy',
        'errorCode': '131047',
        'sentAt': '2026-12-28T10:00:00.000Z',
        'updatedAt': '2026-12-28T10:05:00.000Z',
      },
      {
        'id': 'd2',
        'status': 'read',
        'recipientMasked': '•••9876',
        'senderName': null,
        'errorCode': null,
        'sentAt': '2026-12-28T09:00:00.000Z',
        'updatedAt': '2026-12-28T09:30:00.000Z',
      },
      // Outside the server's status union: dropped, never drawn raw.
      {'id': 'd3', 'status': 'queued', 'recipientMasked': '•••0000'},
    ],
  });

  test('deliveries parse masked, with status and Meta error code (#63)', () {
    final deliveries = WhatsAppDelivery.listFromDto(payload);
    expect(deliveries, hasLength(2));
    expect(deliveries.first.status, WhatsAppDeliveryStatus.failed);
    expect(deliveries.first.recipientMasked, '•••1234');
    expect(deliveries.first.errorCode, '131047');
    expect(deliveries.last.status, WhatsAppDeliveryStatus.read);
    expect(deliveries.last.errorCode, isNull);
  });

  test('delivery lines read in EN and AR, never as raw keys (#63)', () {
    final deliveries = WhatsAppDelivery.listFromDto(payload);
    for (final code in ['en', 'ar']) {
      final t = Strings(code);
      for (final delivery in deliveries) {
        expect(
          delivery.status.label(t),
          isNot(contains('whatsappDelivery')),
          reason: '$code/${delivery.status.wire}',
        );
        expect(delivery.detailLine(t), contains(delivery.recipientMasked));
      }
      expect(t('whatsappDeliveries'), isNot('whatsappDeliveries'));
      expect(t('whatsappNoDeliveries'), isNot('whatsappNoDeliveries'));
    }
    expect(
      deliveries.first.detailLine(const Strings('en')),
      contains('Meta error 131047'),
    );
    expect(
      deliveries.first.detailLine(const Strings('ar')),
      contains('خطأ ميتا 131047'),
    );
    expect(deliveries.first.detailLine(const Strings('en')), contains('Magdy'));
  });

  test('cubit starts hidden, then emits the server list (#63)', () async {
    final deliveries = WhatsAppDelivery.listFromDto(payload);
    final cubit = WhatsAppDeliveriesCubit(
      _FakeProductivity(() async => deliveries),
    );
    expect(cubit.state, isNull);
    await expectLater(cubit.stream, emits(deliveries));
    await cubit.close();
  });

  test('a refused account stays hidden with no error (#63)', () async {
    final cubit = WhatsAppDeliveriesCubit(
      _FakeProductivity(() async => throw StateError('forbidden')),
    );
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state, isNull);
    await cubit.close();
  });
}
