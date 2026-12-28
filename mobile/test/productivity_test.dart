import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/features/productivity/biometric_gate.dart';
import 'package:flow_mobile/features/productivity/offline_approve_queue.dart';
import 'package:flow_mobile/features/productivity/productivity_actions.dart';

class MemoryStore implements QueueStore {
  List<QueuedDecision> entries = [];

  @override
  Future<List<QueuedDecision>> read() async => entries;

  @override
  Future<void> write(List<QueuedDecision> next) async => entries = next;
}

QueuedDecision entry(String doc, int minute) => QueuedDecision(
  idempotencyKey: 'key-$doc',
  documentId: doc,
  action: QueuedAction.approve,
  version: 2,
  queuedAt: DateTime.utc(2026, 12, 27, 12, minute),
);

void main() {
  group('offline approve queue', () {
    test('deciding the same paper again replaces the older entry', () async {
      final queue = OfflineApproveQueue(MemoryStore());
      await queue.enqueue(entry('d1', 1));
      await queue.enqueue(entry('d1', 2));
      expect((await queue.pending()).length, 1);
    });

    test('flush sends oldest first and stops when offline', () async {
      final store = MemoryStore();
      final queue = OfflineApproveQueue(store);
      await queue.enqueue(entry('d2', 2));
      await queue.enqueue(entry('d1', 1));
      final seen = <String>[];
      final result = await queue.flush((e) async {
        seen.add(e.documentId);
        return e.documentId == 'd1'
            ? QueueSendOutcome.sent
            : QueueSendOutcome.offline;
      });
      expect(seen, ['d1', 'd2']);
      expect(result.sent, 1);
      expect(result.remaining, 1);
      expect(store.entries.single.attempts, 1);
    });

    test('a conflicted decision is dropped and reported', () async {
      final queue = OfflineApproveQueue(MemoryStore());
      await queue.enqueue(entry('d1', 1));
      final result = await queue.flush((_) async => QueueSendOutcome.conflict);
      expect(result.conflicted.single.documentId, 'd1');
      expect(result.remaining, 0);
    });

    test('entries survive a json round trip', () {
      final restored = QueuedDecision.fromJson(entry('d1', 1).toJson());
      expect(restored.documentId, 'd1');
      expect(restored.action, QueuedAction.approve);
      expect(QueuedDecision.tryFromJson({'nope': true}), isNull);
    });
  });

  group('biometric gate', () {
    test('only offered when enabled, available and not locked out', () {
      const gate = BiometricGate(enabled: true);
      expect(gate.offerPrompt(BiometricAvailability.available), isTrue);
      expect(gate.offerPrompt(BiometricAvailability.unavailable), isFalse);
      expect(
        const BiometricGate().offerPrompt(BiometricAvailability.available),
        isFalse,
      );
    });

    test('success unlocks and clears failures; cancel uses password', () {
      const gate = BiometricGate(enabled: true, failures: 2);
      final ok = gate.apply(BiometricResult.success);
      expect(ok.outcome, GateOutcome.unlocked);
      expect(ok.gate.failures, 0);
      expect(
        gate.apply(BiometricResult.cancelled).outcome,
        GateOutcome.usePassword,
      );
      expect(
        gate.apply(BiometricResult.unavailable).outcome,
        GateOutcome.usePassword,
      );
    });

    test('repeated failures lock the prompt out', () {
      var gate = const BiometricGate(enabled: true);
      for (var i = 0; i < BiometricGate.maxFailures; i++) {
        gate = gate.apply(BiometricResult.failed).gate;
      }
      expect(gate.lockedOut, isTrue);
      expect(gate.offerPrompt(BiometricAvailability.available), isFalse);
    });
  });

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

    test('whatsapp link and report paths are validated', () {
      expect(whatsAppLink('+20 100-123-4567', 'hi')?.host, 'wa.me');
      expect(whatsAppLink('123', 'hi'), isNull);
      expect(reportPath('people', 'xlsx'), '/reports/people?format=xlsx');
      expect(reportPath('audit', 'exe'), '/audit-log/export?format=csv');
    });
  });
}
