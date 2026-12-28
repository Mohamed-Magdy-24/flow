import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/features/productivity/offline_approve_queue.dart';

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
}
