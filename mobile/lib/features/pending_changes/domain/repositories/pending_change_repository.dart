import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';

/// The checker inbox: privilege changes waiting for a second pair of eyes.
abstract interface class PendingChangeRepository {
  /// The queue this account may see; [mine] narrows it to its own proposals.
  Future<PendingChangeQueue> queue({bool mine = false});

  Future<PendingChange> decide(
    String id,
    PendingDecision decision, {
    String note = '',
  });
}
