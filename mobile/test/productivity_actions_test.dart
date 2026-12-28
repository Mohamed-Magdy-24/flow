import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/productivity/productivity_actions.dart';
import 'package:flow_mobile/features/productivity/productivity_tools.dart';

void main() {
  group('notification actions and links', () {
    test('only known actions on a paper-approval payload are honoured', () {
      final payload = {
        'category': 'paper_approval',
        'documentId': 'doc-1',
        'actions': [
          {'id': 'approve'},
          {'id': 'return'},
          {'id': 'delete_everything'},
        ],
      };
      expect(notificationDecisions(payload), [
        NotificationDecision.approve,
        NotificationDecision.returnPaper,
      ]);
      expect(notificationDecisions({'category': 'paper_update'}), isEmpty);
      expect(notificationDecisions('https://evil.example'), isEmpty);
    });

    test('act request targets the notification endpoint', () {
      const request = NotificationActionRequest(
        notificationId: 'n1',
        decision: NotificationDecision.returnPaper,
        version: 4,
        comment: ' missing invoice ',
      );
      expect(request.path, '/notifications/n1/act');
      expect(request.body, {
        'action': 'return',
        'version': 4,
        'comment': 'missing invoice',
      });
    });

    test('email-paper result reports replay and attachment outcomes (#55)', () {
      final result = EmailPaperResult.fromDto(
        PayloadDto.fromDynamic({
          'replayed': true,
          'attachments': [
            {'filename': 'a.pdf', 'stored': true},
            {'filename': 'b.exe', 'stored': false, 'reason': 'refused'},
            {'filename': 'c.pdf', 'stored': false, 'reason': 'no_file_content'},
          ],
        }),
      );
      expect(result.replayed, isTrue);
      expect(result.storedAttachments, 1);
      expect(result.refusedAttachments, 2);
      final fresh = EmailPaperResult.fromDto(const PayloadDto.empty());
      expect(fresh.replayed, isFalse);
      expect(fresh.storedAttachments, 0);
    });

    test('mailbox poller status reads health without any secret (#55)', () {
      final status = ImapStatus.fromDto(
        PayloadDto.fromDynamic({
          'configured': true,
          'enabled': true,
          'missing': <String>[],
          'pollSeconds': 60,
          'lastPollAt': '2026-12-28T00:00:00.000Z',
          'lastErrorCategory': 'sender_unknown',
          'lastResult': {'unseen': 3, 'created': 1, 'replayed': 1, 'failed': 1},
        }),
      );
      expect(status.configured, isTrue);
      expect(status.enabled, isTrue);
      expect(status.lastErrorCategory, 'sender_unknown');
      expect(status.created, 1);
      expect(status.failed, 1);
      final bare = ImapStatus.fromDto(const PayloadDto.empty());
      expect(bare.configured, isFalse);
      expect(bare.hasLastResult, isFalse);
    });

    test('demo-data result tracks count, skipped types and removal (#51)', () {
      expect(
        DemoDataResult.fromStatus(PayloadDto.fromDynamic({'demoDrafts': 3}))
            .demoDrafts,
        3,
      );
      final created = DemoDataResult.fromAction(
        PayloadDto.fromDynamic({
          'created': ['CDV', 'PR'],
          'skipped': [
            {'typeCode': 'INV', 'reason': 'refused'},
            {'reason': 'refused'},
          ],
        }),
        knownDrafts: 1,
      );
      expect(created.demoDrafts, 3);
      expect(created.skipped, ['INV']);
      final removed = DemoDataResult.fromAction(
        PayloadDto.fromDynamic({'removed': 3}),
        knownDrafts: 3,
      );
      expect(removed.demoDrafts, 0);
      expect(removed.removed, 3);
      expect(
        DemoDataResult.fromStatus(
          PayloadDto.fromDynamic({
            'demoDrafts': 2,
            'demoTenant': {'code': 'DEMO', 'active': true},
          }),
        ).tenantActive,
        isTrue,
      );
      expect(
        DemoDataResult.fromStatus(
          PayloadDto.fromDynamic({'demoDrafts': 0, 'demoTenant': null}),
        ).tenantActive,
        isFalse,
      );
    });

    test('whatsapp link and report paths are validated', () {
      expect(whatsAppLink('+20 100-123-4567', 'hi')?.host, 'wa.me');
      expect(whatsAppLink('123', 'hi'), isNull);
      expect(reportPath('people', 'xlsx'), '/reports/people?format=xlsx');
      expect(reportPath('audit', 'exe'), '/audit-log/export?format=csv');
    });
  });
}
